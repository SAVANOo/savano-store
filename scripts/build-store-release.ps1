param(
  [switch]$Publish,
  [switch]$SkipSmokeTest,
  [string]$VersionName,
  [int]$VersionCode
)

# ============================================================================
# Savano Store — Build & Release (Rule 1.x / Rule 2.x)
#
# 1. Testes + tsc + lint
# 2. assembleRelease (R8 + Hermes)
# 3. apksigner verify (v2/v3) + signerSha256 (Rule 1.6)
# 4. release-manifest.json completo, UTF-8 sem BOM (Rule 1.5)
# 5. Smoke test do APK release em emulador/aparelho (Rule 1.7)
# 6. gh release + catalog.json + index.html (Rule 2.2 / 2.3), com -Publish
# ============================================================================

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

function Get-SdkRoot {
  if ($env:ANDROID_HOME) { return $env:ANDROID_HOME }
  if ($env:ANDROID_SDK_ROOT) { return $env:ANDROID_SDK_ROOT }
  return (Join-Path $env:LOCALAPPDATA 'Android\Sdk')
}

function Get-BuildTool([string]$name) {
  $sdkRoot = Get-SdkRoot
  $buildToolsDir = Join-Path $sdkRoot 'build-tools'
  if (-not (Test-Path $buildToolsDir)) { throw "Android build-tools não encontrado em $buildToolsDir" }
  $candidate = Get-ChildItem $buildToolsDir -Directory |
    Sort-Object { [version]($_.Name) } -Descending |
    ForEach-Object { Join-Path $_.FullName $name } |
    Where-Object { Test-Path $_ } |
    Select-Object -First 1
  if (-not $candidate) { throw "$name não encontrado em $buildToolsDir" }
  return $candidate
}

function Read-AppConfig {
  $config = Get-Content (Join-Path $projectRoot 'app.json') -Raw | ConvertFrom-Json
  return $config.expo
}

$expo = Read-AppConfig
if (-not $VersionName) { $VersionName = $expo.version }
if (-not $VersionCode) { $VersionCode = [int]$expo.android.versionCode }
if (-not $VersionName -or -not $VersionCode) {
  throw "versionName/versionCode ausentes em app.json"
}

Write-Host "Release Savano Store v$VersionName (versionCode=$VersionCode)" -ForegroundColor Cyan

# Rule 1.3: o CMake 3.22.1 empacotado no AGP traz um Ninja sem suporte a caminhos
# longos (>260 chars) e o codegen C++ do React Native estoura esse limite.
$cmakeVersion = '3.31.6'
$cmakeRoot = Join-Path (Get-SdkRoot) "cmake\$cmakeVersion"
if (-not (Test-Path (Join-Path $cmakeRoot 'bin\cmake.exe'))) {
  Write-Host "2. Instalando CMake $cmakeVersion (Ninja com long paths) no Android SDK..." -ForegroundColor Cyan
  $zip = Join-Path $env:TEMP "cmake-$cmakeVersion-windows.zip"
  $staging = Join-Path $env:TEMP "cmake-$cmakeVersion-staging"
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -Uri "https://dl.google.com/android/repository/cmake-$cmakeVersion-windows.zip" -OutFile $zip -UseBasicParsing
  if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
  Expand-Archive -Path $zip -DestinationPath $staging -Force
  New-Item -ItemType Directory -Path (Split-Path $cmakeRoot -Parent) -Force | Out-Null
  Move-Item $staging $cmakeRoot -Force
  Remove-Item $zip -Force
  if (-not (Test-Path (Join-Path $cmakeRoot 'bin\cmake.exe'))) { throw "Falha ao instalar CMake $cmakeVersion" }
}

Write-Host "1. Validando testes, TypeScript e ESLint..." -ForegroundColor Cyan
npm.cmd test
if ($LASTEXITCODE -ne 0) { throw "Falha nos testes unitarios" }
npx.cmd tsc --noEmit
if ($LASTEXITCODE -ne 0) { throw "Falha no tsc" }
npx.cmd expo lint
if ($LASTEXITCODE -ne 0) { throw "Falha no expo lint" }

if (-not (Test-Path (Join-Path $projectRoot 'android'))) {
  throw "Pasta android/ ausente. Rode 'npx expo prebuild --platform android --no-install' antes do release."
}

Write-Host "3. Gerando build nativo Android (assembleRelease)..." -ForegroundColor Cyan
Push-Location (Join-Path $projectRoot 'android')
$env:JAVA_TOOL_OPTIONS = '-Dfile.encoding=UTF-8'
.\gradlew.bat assembleRelease --no-daemon
$gradleExit = $LASTEXITCODE
Pop-Location
if ($gradleExit -ne 0) { throw "Falha no Gradle assembleRelease" }

$apkSource = Join-Path $projectRoot 'android\app\build\outputs\apk\release\app-release.apk'
if (-not (Test-Path $apkSource)) {
  throw "APK release nao encontrado em $apkSource"
}

$releaseDir = Join-Path $projectRoot 'dist'
New-Item -ItemType Directory -Path $releaseDir -Force | Out-Null
$apkName = "savano-store-v$VersionName-universal.apk"
$apkDest = Join-Path $releaseDir $apkName
Copy-Item $apkSource $apkDest -Force

Write-Host "4. Verificando assinatura (APK Signature Scheme v2/v3)..." -ForegroundColor Cyan
$apksigner = Get-BuildTool 'apksigner.bat'
$signerOutput = & $apksigner verify --verbose --print-certs $apkDest 2>&1
if ($LASTEXITCODE -ne 0) {
  $signerOutput | Out-String | Write-Host
  throw "apksigner verify falhou: APK sem assinatura v2/v3 válida"
}
$v2Ok = ($signerOutput | Select-String -Pattern 'v2 scheme \(APK Signature Scheme v2\): true').Count -gt 0
$v3Ok = ($signerOutput | Select-String -Pattern 'v3 scheme \(APK Signature Scheme v3\): true').Count -gt 0
if (-not ($v2Ok -or $v3Ok)) { throw "APK não usa APK Signature Scheme v2/v3 (Rule 1.6)" }

$signerLine = $signerOutput | Select-String -Pattern 'certificate SHA-256 digest:\s*([a-fA-F0-9]{64})' | Select-Object -First 1
if (-not $signerLine) { throw "Não foi possível extrair signerSha256 do APK" }
$signerSha256 = $signerLine.Matches[0].Groups[1].Value.ToLower()

$sha256 = (Get-FileHash $apkDest -Algorithm SHA256).Hash.ToLower()
$sizeBytes = (Get-Item $apkDest).Length

$aapt = Get-BuildTool 'aapt.exe'
$badging = & $aapt dump badging $apkDest
$minSdk = [int](($badging | Select-String -Pattern "sdkVersion:'(\d+)'").Matches[0].Groups[1].Value)
$targetSdkLine = $badging | Select-String -Pattern "targetSdkVersion:'(\d+)'" | Select-Object -First 1
$targetSdk = if ($targetSdkLine) { [int]$targetSdkLine.Matches[0].Groups[1].Value } else { $minSdk }

$tag = "v$VersionName"
$apkUrl = "https://github.com/SAVANOo/savano-store/releases/download/$tag/$apkName"

$manifest = [ordered]@{
  packageId = 'com.savanostore.app'
  name = 'Savano Store'
  tagline = 'Loja pessoal Android para distribuir e atualizar seus APKs com SHA-256.'
  description = 'Instale, atualize e abra aplicativos do ecossistema Savano com verificação SHA-256, pinning de certificado e cache offline.'
  category = 'Utilitários'
  iconUrl = 'https://raw.githubusercontent.com/SAVANOo/savano-store/main/assets/icon.png'
  versionName = $VersionName
  versionCode = $VersionCode
  abi = 'universal'
  apkFileName = $apkName
  apkUrl = $apkUrl
  sizeBytes = $sizeBytes
  sha256 = $sha256
  signerSha256 = $signerSha256
  releasedAt = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
  minSdk = $minSdk
  targetSdk = $targetSdk
  changelog = @(
    "Verificação periódica em background (a cada 12h) com notificação local de atualizações disponíveis",
    "Auto-atualização: a própria Savano Store agora aparece no catálogo com pinning de certificado",
    "Dependências alinhadas ao Expo SDK 58.1.3 / React Native 0.88.2 e expo-doctor 20/20"
  )
}

$manifestPath = Join-Path $releaseDir 'release-manifest.json'
[System.IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 4), $utf8NoBom)

Write-Host "✅ APK: $apkDest" -ForegroundColor Green
Write-Host "   sizeBytes=$sizeBytes sha256=$sha256 signerSha256=$signerSha256 sdk=$minSdk..$targetSdk" -ForegroundColor Green

if ($SkipSmokeTest) {
  Write-Host "5. Smoke test ignorado (-SkipSmokeTest)." -ForegroundColor Yellow
} else {
  Write-Host "5. Smoke test do APK release (Rule 1.7)..." -ForegroundColor Cyan
  $sdkRoot = Get-SdkRoot
  $adb = Join-Path $sdkRoot 'platform-tools\adb.exe'
  $emu = Join-Path $sdkRoot 'emulator\emulator.exe'
  if (-not (Test-Path $adb)) { throw "adb não encontrado em $adb" }

  $startedEmulator = $false
  $devices = (& $adb devices) | Select-String -Pattern '\sdevice$'
  if (-not $devices) {
    if (-not (Test-Path $emu)) { throw "Nenhum device em adb devices e emulator.exe ausente" }
    $avd = (& $emu -list-avds | Where-Object { $_.Trim() -ne '' } | Select-Object -First 1)
    if (-not $avd) { throw "Nenhum device conectado e nenhum AVD disponível" }
    Write-Host "   Subindo AVD '$avd' headless..." -ForegroundColor Yellow
    Start-Process -FilePath $emu -ArgumentList @('-avd', $avd, '-no-window', '-no-audio', '-no-boot-anim') | Out-Null
    $startedEmulator = $true

    $booted = $false
    for ($i = 0; $i -lt 120; $i++) {
      Start-Sleep -Seconds 3
      $state = (& $adb shell getprop sys.boot_completed 2>$null)
      if ($state -and $state.Trim() -eq '1') { $booted = $true; break }
    }
    if (-not $booted) { throw "Emulador não concluiu o boot em 6 minutos" }
  }

  try {
    $launchable = ($badging | Select-String -Pattern "launchable-activity: name='([^']+)'" | Select-Object -First 1)
    if (-not $launchable) { throw "Activity LAUNCHER não encontrada no APK" }
    $activity = $launchable.Matches[0].Groups[1].Value

    & $adb install -r $apkDest
    if ($LASTEXITCODE -ne 0) { throw "adb install falhou" }

    & $adb logcat -c
    & $adb shell am start -W -n $activity
    Start-Sleep -Seconds 8

    $crashes = (& $adb logcat -d -s AndroidRuntime:E ReactNativeJS:E) | Select-String -Pattern 'FATAL EXCEPTION|ExceptionInInitializerError|Unable to load script'
    if ($crashes) {
      $crashes | Out-String | Write-Host
      throw "Smoke test detectou crash no boot do APK release"
    }

    $pid = (& $adb shell pidof 'com.savanostore.app')
    if (-not $pid) { throw "Processo com.savanostore.app não está rodando após o boot" }
    Write-Host "   ✅ Boot OK (pid=$pid)" -ForegroundColor Green
  } finally {
    if ($startedEmulator) {
      Write-Host "   Encerrando emulador iniciado pelo script..." -ForegroundColor Yellow
      & $adb emu kill | Out-Null
    }
  }
}

if ($Publish) {
  Write-Host "6. Publicando release $tag no GitHub..." -ForegroundColor Cyan
  $gh = 'C:\Program Files\GitHub CLI\gh.exe'
  if (-not (Test-Path $gh)) { $gh = 'gh' }
  & $gh release create $tag $apkDest $manifestPath --repo SAVANOo/savano-store --title "Savano Store $tag" --notes "Release $tag`n`n$($manifest.changelog -join "`n")" --clobber
  if ($LASTEXITCODE -ne 0) {
    & $gh release upload $tag $apkDest $manifestPath --repo SAVANOo/savano-store --clobber
    if ($LASTEXITCODE -ne 0) { throw "Falha ao publicar assets na release $tag" }
  }

  Write-Host "7. Atualizando catalog/catalog.json..." -ForegroundColor Cyan
  node scripts/publish-release.mjs --manifest $manifestPath --release-base-url "https://github.com/SAVANOo/savano-store/releases/download/$tag" --apk $apkDest --signer-sha256 $signerSha256 --catalog catalog/catalog.json
  if ($LASTEXITCODE -ne 0) { throw "Falha ao atualizar o catálogo" }

  $indexPath = Join-Path $projectRoot 'index.html'
  if (Test-Path $indexPath) {
    $html = [System.IO.File]::ReadAllText($indexPath)
    $html = $html -replace 'https://github\.com/SAVANOo/savano-store/releases/download/v[^"]+\.apk', $apkUrl
    $html = $html -replace '(<span class="dot"></span>\s*)v[0-9]+\.[0-9]+\.[0-9]+', "`${1}$tag"
    [System.IO.File]::WriteAllText($indexPath, $html, $utf8NoBom)
    Write-Host "✅ index.html atualizado para $tag" -ForegroundColor Green
  }
} else {
  Write-Host "Publicação ignorada. Rode com -Publish para subir a release e o catálogo." -ForegroundColor Yellow
}
