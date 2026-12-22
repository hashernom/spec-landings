# Instala la skill Spec Landings en ~/.agents/skills, ~/.claude/skills y
# ~/.config/opencode/skills. Por defecto crea junctions al repo (Windows).
# Uso:
#   powershell -ExecutionPolicy Bypass -File install-harness.ps1
#   powershell -ExecutionPolicy Bypass -File install-harness.ps1 -Copy -Target "C:\ruta\spec-landings"
#   powershell -ExecutionPolicy Bypass -File install-harness.ps1 -Remove
param(
  [string]$Target = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path,
  [switch]$Copy,
  [switch]$Remove
)

$ErrorActionPreference = 'Stop'
$homeDir = [Environment]::GetFolderPath('UserProfile')
$destinations = @(
  (Join-Path $homeDir '.agents\skills\spec-landings'),
  (Join-Path $homeDir '.claude\skills\spec-landings'),
  (Join-Path $homeDir '.config\opencode\skills\spec-landings')
)

if (-not (Test-Path (Join-Path $Target 'SKILL.md'))) {
  throw "Target inválido: $Target (falta SKILL.md)"
}

function Remove-IfOurs($path) {
  if (-not (Test-Path -LiteralPath $path)) { return }
  $item = Get-Item -LiteralPath $path -Force
  if ($item.LinkType -in @('Junction', 'SymbolicLink') -or $item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
    (Get-Item -LiteralPath $path -Force).Delete()
    Write-Host "  eliminado enlace: $path"
  } else {
    throw "Existe una carpeta real en $path; no la borro. Movéla o usá -Remove manualmente."
  }
}

foreach ($dest in $destinations) {
  $parent = Split-Path -Parent $dest
  if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Force -Path $parent | Out-Null }
  if ($Remove) {
    Remove-IfOurs $dest
    continue
  }
  if (Test-Path -LiteralPath $dest) {
    $item = Get-Item -LiteralPath $dest -Force
    if ($item.LinkType -in @('Junction', 'SymbolicLink') -or $item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
      $item.Delete()
    } else {
      throw "Existe una carpeta real en $dest; no la sobrescribo."
    }
  }
  if ($Copy) {
    Copy-Item -LiteralPath $Target -Destination $dest -Recurse -Force
    Write-Host "  copiado: $dest"
  } else {
    New-Item -ItemType Junction -Path $dest -Target $Target | Out-Null
    Write-Host "  enlazado: $dest -> $Target"
  }
}

if ($Remove) { Write-Host 'Skill desinstalada de los harnesses.' }
else { Write-Host "Skill instalada. Verificá con: node `"$Target/scripts/preflight.mjs`" --root <workspace>" }
