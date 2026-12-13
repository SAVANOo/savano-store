param(
  [switch]$Publish,
  [switch]$SkipBuild,
  [string]$VersionName
)

# ============================================================================
# Savano Store Desktop — Build & Release (Rule 1.x / Rule 2.1 / Rule 2.2 / 2.5)
#
# 1. Testes + typecheck do repo
# 2. Vite build + Tauri build (NSIS para a landing page)
# 3. Pacote PORTÁTIL (zip) consumível pelo instalador do Store Desktop
# 4. desktop-manifest.json (UTF-8 sem BOM) com sha256/sizeBytes reais
# 5. gh release create/upload --clobber (Rule 2.2)
# 6. publish-release.mjs --desktop-manifest → catalog.json (Rule 2.3 / 2.5)
#
# Por que o zip: o motor de instalação da Store Desktop (`install_or_update_app`)
# extrai zip ou copia um binário único — ele NÃO executa instalador NSIS. O
# `setup.exe` continua sendo o caminho de primeira instalação na landing page.
# ============================================================================

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$desktopDir = Join-Path $projectRoot 'apps\desktop'
$tauriDir = Join-Path $desktopDir 'src-tauri'
Set-Location $projectRoot

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$repo = 'SAVANOo/savano-store'
$packageId = 'com.savanostore.app'
$exeName = 'savano-store-desktop.exe'

$tauriConf = Get-Content (Join-Path $tauriDir 'tauri.conf.json') -Raw | ConvertFrom-Json
if (-not $VersionName) { $VersionName = $tauriConf.version }
if (-not $VersionName) { throw 'VersionName ausente em apps/desktop/src-tauri/tauri.conf.json' }

$tag = "v$VersionName"
$releaseBaseUrl = "https://github.com/$repo/releases/download/$tag"
$zipName = "savano-store-desktop-$tag-windows-x64-portable.zip"
$distDir = Join-Path $projectRoot 'dist\desktop'
$zipPath = Join-Path $distDir $zipName
$manifestPath = Join-Path $distDir 'desktop-manifest.json'
$releaseDir = Join-Path $tauriDir 'target\release'

Write-Host "Savano Store Desktop $tag" -ForegroundColor Cyan

if (-not $SkipBuild) {
  Write-Host '1. Testes + typecheck do repositório...' -ForegroundColor Cyan
  & npm test
  if ($LASTEXITCODE -ne 0) { throw 'Testes falharam' }
  & npm run typecheck
  if ($LASTEXITCODE -ne 0) { throw 'Typecheck falhou' }

  Write-Host '2. Build do frontend + binário Tauri (release)...' -ForegroundColor Cyan
  Push-Location $desktopDir
  try {
    & npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build do Vite falhou' }
    & npx tauri build --no-bundle
    if ($LASTEXITCODE -ne 0) { throw 'Build do Tauri falhou' }
  } finally {
    Pop-Location
  }
}

$exePath = Join-Path $releaseDir $exeName
if (-not (Test-Path $exePath)) { throw "Binário não encontrado: $exePath" }

Write-Host '3. Montando pacote portátil (zip)...' -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $distDir | Out-Null
$stageDir = Join-Path $distDir 'stage'
if (Test-Path $stageDir) { Remove-Item $stageDir -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stageDir | Out-Null

Copy-Item $exePath (Join-Path $stageDir $exeName) -Force
# Recursos/ícones que o instalador da Store possa precisar copiar junto.
$iconDir = Join-Path $tauriDir 'icons'
if (Test-Path $iconDir) {
  Copy-Item $iconDir (Join-Path $stageDir 'icons') -Recurse -Force
}
Copy-Item (Join-Path $projectRoot 'LICENSE') (Join-Path $stageDir 'LICENSE') -Force -ErrorAction SilentlyContinue

if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
Compress-Archive -Path (Join-Path $stageDir '*') -DestinationPath $zipPath -CompressionLevel Optimal -Force
Remove-Item $stageDir -Recurse -Force
Write-Host "   ✅ $zipPath" -ForegroundColor Green

Write-Host '4. Gerando desktop-manifest.json com SHA-256 do pacote...' -ForegroundColor Cyan
$bytes = [System.IO.File]::ReadAllBytes($zipPath)
$sha256 = (Get-FileHash $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
$sizeBytes = $bytes.Length

$manifest = [ordered]@{
  packageId = $packageId
  platform = 'windows'
  artifact = [ordered]@{
    url = "$releaseBaseUrl/$zipName"
    sha256 = $sha256
    sizeBytes = $sizeBytes
    format = 'zip'
    executable = $exeName
    versionName = $VersionName
    releasedAt = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
  }
}
[System.IO.File]::WriteAllText($manifestPath, ($manifest | ConvertTo-Json -Depth 5), $utf8NoBom)
Write-Host "   ✅ sha256=$sha256 size=$sizeBytes" -ForegroundColor Green

if ($Publish) {
  Write-Host "5. Publicando $tag no GitHub (zip + manifesto)..." -ForegroundColor Cyan
  $gh = 'C:\Program Files\GitHub CLI\gh.exe'
  if (-not (Test-Path $gh)) { $gh = 'gh' }

  & $gh release view $tag --repo $repo *> $null
  $releaseExists = ($LASTEXITCODE -eq 0)
  if ($releaseExists) {
    & $gh release upload $tag $zipPath $manifestPath --repo $repo --clobber
  } else {
    & $gh release create $tag $zipPath $manifestPath --repo $repo `
      --title "Savano Store Desktop $tag" `
      --notes "Savano Store Desktop $tag — pacote portátil Windows x64 (zip) para instalação pela Savano Store Desktop. SHA-256: $sha256"
  }
  if ($LASTEXITCODE -ne 0) { throw "Falha ao publicar assets na release $tag" }

  Write-Host '6. Registrando a linha desktop no catalog/catalog.json...' -ForegroundColor Cyan
  node scripts/publish-release.mjs --desktop-manifest $manifestPath --catalog catalog/catalog.json
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao atualizar o catálogo' }

  Write-Host '✅ Release publicada e catálogo atualizado.' -ForegroundColor Green
  Write-Host "   Próximo passo: atualizar o link do setup.exe/versão em index.html se o bump for de produto." -ForegroundColor Yellow
} else {
  Write-Host 'Publicação ignorada. Rode com -Publish para subir a release e o catálogo.' -ForegroundColor Yellow
}
