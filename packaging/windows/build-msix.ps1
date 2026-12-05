# Gera o pacote MSIX do GilNotes a partir do build de release do Tauri.
#
# Uso (no Windows, depois de `npm run tauri build -- --no-bundle`):
#   ./packaging/windows/build-msix.ps1 -Version 0.1.0.0
#
# Para a Microsoft Store, passe -IdentityName e -Publisher com os valores do
# Partner Center. O pacote sai sem assinatura: a Store assina na publicação.
# Para instalar no seu PC antes, assine com um certificado de teste
# (veja docs/WINDOWS.md).
param(
  [Parameter(Mandatory = $true)][string]$Version,
  [string]$IdentityName = "GilLemos.GilNotes",
  [string]$Publisher = "CN=GilLemos",
  [string]$PublisherDisplayName = "Gil Lemos",
  [ValidateSet("x64", "arm64")][string]$Arch = "x64",
  [string]$Target = "x86_64-pc-windows-msvc"
)
$ErrorActionPreference = "Stop"
$root = Resolve-Path "$PSScriptRoot/../.."
$exe = Join-Path $root "src-tauri/target/$Target/release/gilnotes.exe"
if (-not (Test-Path $exe)) { $exe = Join-Path $root "src-tauri/target/release/gilnotes.exe" }
if (-not (Test-Path $exe)) { throw "gilnotes.exe não encontrado. Rode o build de release antes." }

$stage = Join-Path $root "target-msix/stage"
$out = Join-Path $root "target-msix"
Remove-Item -Recurse -Force $stage -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$stage/Assets" | Out-Null

Copy-Item $exe "$stage/gilnotes.exe"
$icons = Join-Path $root "src-tauri/icons"
Copy-Item "$icons/StoreLogo.png", "$icons/Square150x150Logo.png", "$icons/Square44x44Logo.png" "$stage/Assets/"

(Get-Content "$PSScriptRoot/AppxManifest.template.xml" -Raw).
  Replace("{{IDENTITY_NAME}}", $IdentityName).
  Replace("{{PUBLISHER}}", $Publisher).
  Replace("{{PUBLISHER_DISPLAY_NAME}}", $PublisherDisplayName).
  Replace("{{VERSION}}", $Version).
  Replace("{{ARCH}}", $Arch) | Set-Content -Encoding UTF8 "$stage/AppxManifest.xml"

# makeappx vem com o Windows SDK.
$makeappx = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\*\x64\makeappx.exe" |
  Sort-Object FullName -Descending | Select-Object -First 1
if (-not $makeappx) { throw "makeappx.exe não encontrado. Instale o Windows SDK." }

$msix = Join-Path $out "GilNotes_${Version}_${Arch}.msix"
& $makeappx.FullName pack /d $stage /p $msix /o
if ($LASTEXITCODE -ne 0) { throw "makeappx falhou" }
Write-Host "MSIX gerado em $msix"
