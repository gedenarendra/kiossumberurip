# Salin folder backend ke backend/ jika belum ada (Windows: pindah bisa gagal bila file dikunci IDE)
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
if (-not $Test-Path (Join-Path $root 'backend')) {
  $root = Split-Path $PSScriptRoot -Parent
}
Set-Location $root

$dirs = @('data', 'database', 'scripts', 'src')
foreach ($d in $dirs) {
  if (-not (Test-Path $d)) { continue }
  $dest = Join-Path 'backend' $d
  if (Test-Path (Join-Path $dest 'server.js') -or Test-Path (Join-Path $dest 'import.js')) {
    Write-Host "Skip copy $d (backend target already has content)"
    continue
  }
  New-Item -ItemType Directory -Force -Path 'backend' | Out-Null
  robocopy $d $dest /E /NFL /NDL /NJH /NJS /nc /ns /np | Out-Null
  if ($LASTEXITCODE -ge 8) { throw "robocopy failed for $d (exit $LASTEXITCODE)" }
  Write-Host "Copied $d -> $dest"
}
Write-Host 'Done. Close IDE locks, then remove duplicate root folders: data, database, scripts, src (if still present).'
