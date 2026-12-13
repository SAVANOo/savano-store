param(
  [switch]$Publish,
  [switch]$SkipBuild,
  [string]$VersionName
)

# ============================================================================
# Savano Store Desktop — Build & Release (Rule 1.x / Rule 2.1 / 2.2 / 2.3 / 2.4 / 2.5)
#
# 1. Testes + typecheck do repositório
# 2. Vite build + Tauri build (bundle NSIS = setup.exe da landing page)
# 3. Pacote PORTÁTIL (zip) — formato que o instalador da Store Desktop consome
# 4. desktop-manifest.json (UTF-8 sem BOM) com sha256/sizeBytes reais do zip
# 5. gh release create/upload --clobber (zip + setup + manifesto)
# 6. index.html + site.js apontando para o setup/versão novos
# 7. publish-release.mjs --desktop-manifest -> catalog.json (Rule 2.3 / 2.5)
#
# Por que os dois artefatos: o motor de instalação da Store Desktop
# (`install_or_update_app`) extrai zip ou copia um binário único — ele NÃO
# executa instalador NSIS. O setup.exe continua sendo o caminho de primeira
# instalação via landing page.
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
$setupName = "savano-store-desktop-$tag-windows-x64-setup.exe"
$distDir = Join-Path $projectRoot 'dist\desktop'
$zipPath = Join-Path $distDir $zipName
$setupPath = Join-Path $distDir $setupName
$manifestPath = Join-Path $distDir 'desktop-manifest.json'
$releaseDir = Join-Path $tauriDir 'target\release'
$setupUrl = "$releaseBaseUrl/$setupName"

function Update-LandingPage([string]$relativePath, [object[]]$replacements) {
  $target = Join-Path $projectRoot $relativePath
  if (-not (Test-Path $target)) {
    Write-Host "   $relativePath não encontrado; nada a atualizar." -ForegroundColor Yellow
    return
  }
  $content = [System.IO.File]::ReadAllText($target)
  $original = $content
  foreach ($pair in $replacements) {
    $pattern = [string]$pair[0]
    $replacement = [string]$pair[1]
    $content = $content -replace $pattern, $replacement
  }
  if ($content -ne $original) {
    [System.IO.File]::WriteAllText($target, $content, $utf8NoBom)
    Write-Host "   OK: $relativePath atualizado" -ForegroundColor Green
  } else {
    Write-Host "   $relativePath já estava atualizado." -ForegroundColor Yellow
  }
}

Write-Host "Savano Store Desktop $tag" -ForegroundColor Cyan

if (-not $SkipBuild) {
  Write-Host '1. Testes + typecheck do repositório...' -ForegroundColor Cyan
  & npm test
  if ($LASTEXITCODE -ne 0) { throw 'Testes falharam' }
  & npm run typecheck
  if ($LASTEXITCODE -ne 0) { throw 'Typecheck falhou' }

  Write-Host '2. Build do frontend + binário Tauri (release, bundle NSIS)...' -ForegroundColor Cyan
  Push-Location $desktopDir
  try {
    & npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Build do Vite falhou' }
    & npx tauri build --bundles nsis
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
$iconDir = Join-Path $tauriDir 'icons'
if (Test-Path $iconDir) {
  Copy-Item $iconDir (Join-Path $stageDir 'icons') -Recurse -Force
}
$licensePath = Join-Path $projectRoot 'LICENSE'
if (Test-Path $licensePath) { Copy-Item $licensePath (Join-Path $stageDir 'LICENSE') -Force }

if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
Compress-Archive -Path (Join-Path $stageDir '*') -DestinationPath $zipPath -CompressionLevel Optimal -Force
Remove-Item $stageDir -Recurse -Force
Write-Host "   OK: $zipName" -ForegroundColor Green

# Setup NSIS do Tauri renomeado para o padrão de artefato do ecossistema.
# Casa a versão EXATA: pegar o setup mais recente por data já renomeou o 1.1.2
# como 1.1.3 (artefato errado publicado com nome de versão nova).
$nsisDir = Join-Path $releaseDir 'bundle\nsis'
$builtSetup = $null
if (Test-Path $nsisDir) {
  $builtSetup = Get-ChildItem $nsisDir -Filter ('*_' + $VersionName + '_x64-setup.exe') |
    Select-Object -First 1
}
if ($builtSetup) {
  Copy-Item $builtSetup.FullName $setupPath -Force
  Write-Host "   OK: $setupName" -ForegroundColor Green
} elseif (Test-Path $setupPath) {
  Write-Host "   Reutilizando setup existente: $setupName" -ForegroundColor Yellow
} else {
  Write-Host '   Setup NSIS ausente para esta versão: apenas o zip será publicado.' -ForegroundColor Yellow
}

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
Write-Host "   OK: sha256=$sha256 size=$sizeBytes" -ForegroundColor Green

if (-not $Publish) {
  Write-Host 'Publicação ignorada. Rode com -Publish para subir a release e o catálogo.' -ForegroundColor Yellow
  exit 0
}

Write-Host "5. Publicando $tag no GitHub (zip + setup + manifesto)..." -ForegroundColor Cyan
$gh = 'C:\Program Files\GitHub CLI\gh.exe'
if (-not (Test-Path $gh)) { $gh = 'gh' }

# `gh release view` sai com erro quando a release ainda não existe.
$prevEap = $ErrorActionPreference
$ErrorActionPreference = 'SilentlyContinue'
& $gh release view $tag --repo $repo *> $null
$releaseExists = ($LASTEXITCODE -eq 0)
$ErrorActionPreference = $prevEap

$assets = @($zipPath, $manifestPath)
if (Test-Path $setupPath) { $assets += $setupPath }

if ($releaseExists) {
  & $gh release upload $tag @assets --repo $repo --clobber
} else {
  & $gh release create $tag @assets --repo $repo `
    --title "Savano Store Desktop $tag" `
    --notes "Savano Store Desktop $tag — zip portátil Windows x64 para a Savano Store Desktop e setup.exe para a primeira instalação. SHA-256 do zip: $sha256"
}
if ($LASTEXITCODE -ne 0) { throw "Falha ao publicar assets na release $tag" }
Write-Host '   OK: assets publicados' -ForegroundColor Green

Write-Host '6. Atualizando index.html e site.js (setup + versão da linha desktop)...' -ForegroundColor Cyan
$setupPattern = 'https://github\.com/SAVANOo/savano-store/releases/download/v[0-9.]+/savano-store-desktop-v[0-9.]+-windows-x64-setup\.exe'
Update-LandingPage 'index.html' @(
  @($setupPattern, $setupUrl),
  @('Baixar v[0-9.]+ para Windows', "Baixar $tag para Windows"),
  @('Windows v[0-9.]+ \(\.exe\)', "Windows $tag (.exe)"),
  @('(<span class="nav-dot" aria-hidden="true"></span>\s*)v[0-9]+\.[0-9]+\.[0-9]+', "`${1}$tag")
)
Update-LandingPage 'site.js' @(
  @($setupPattern, $setupUrl),
  @('Baixar v[0-9.]+ para Windows \(\.exe\)', "Baixar $tag para Windows (.exe)")
)

Write-Host '7. Registrando a linha desktop no catalog/catalog.json...' -ForegroundColor Cyan
& node scripts/publish-release.mjs --desktop-manifest $manifestPath --catalog catalog/catalog.json
if ($LASTEXITCODE -ne 0) { throw 'Falha ao atualizar o catálogo' }

Write-Host '✅ Release publicada e catálogo atualizado.' -ForegroundColor Green
Write-Host '   Próximo passo: revisar o diff de index.html/site.js/catalog.json e commitar.' -ForegroundColor Yellow
