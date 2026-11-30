# Respaldo de la base de datos de SIGA en una memoria USB (respaldo semanal, cap. 7.6).
# Lo llama "Respaldar en USB.bat". Se puede pasar una carpeta de destino para probar:
#   powershell -ExecutionPolicy Bypass -File scripts\respaldo-usb.ps1 D:\otra\carpeta
param([string]$Destino)

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

if (-not $Destino) {
  # Unidades extraíbles (memorias USB)
  $usbs = @(Get-CimInstance Win32_LogicalDisk -Filter "DriveType=2" | Where-Object { $_.Size -gt 0 })
  if ($usbs.Count -eq 0) {
    Write-Host ""
    Write-Host "  No se encontró ninguna memoria USB." -ForegroundColor Yellow
    Write-Host "  Conéctela y vuelva a hacer doble clic en 'Respaldar en USB'."
    exit 1
  }
  if ($usbs.Count -eq 1) {
    $usb = $usbs[0]
  } else {
    Write-Host ""
    Write-Host "  Hay varias memorias USB conectadas:"
    for ($i = 0; $i -lt $usbs.Count; $i++) {
      $libre = [math]::Round($usbs[$i].FreeSpace / 1GB, 1)
      Write-Host ("   {0}) {1}  {2}  ({3} GB libres)" -f ($i + 1), $usbs[$i].DeviceID, $usbs[$i].VolumeName, $libre)
    }
    $op = Read-Host "  ¿En cuál guardo el respaldo? (número)"
    $n = 0
    if (-not [int]::TryParse($op, [ref]$n) -or $n -lt 1 -or $n -gt $usbs.Count) {
      Write-Host "  Opción no válida. No se hizo el respaldo." -ForegroundColor Yellow
      exit 1
    }
    $usb = $usbs[$n - 1]
  }
  $Destino = Join-Path $usb.DeviceID "SIGA-respaldos"
}

Write-Host ""
Write-Host "  Guardando respaldo en $Destino ..."
& node scripts/respaldo.mjs $Destino
if ($LASTEXITCODE -ne 0) {
  Write-Host "  No se pudo hacer el respaldo." -ForegroundColor Red
  exit 1
}

$copias = @(Get-ChildItem $Destino -Filter "siga-*.db" | Sort-Object LastWriteTime -Descending)
Write-Host ""
Write-Host "  Listo. Respaldos guardados en la memoria ($($copias.Count) en total, los más recientes):" -ForegroundColor Green
$copias | Select-Object -First 5 | ForEach-Object {
  Write-Host ("   · {0}   {1:dd/MM/yyyy HH:mm}   {2} KB" -f $_.Name, $_.LastWriteTime, [math]::Round($_.Length / 1KB))
}
Write-Host ""
Write-Host "  Para recuperar un respaldo: cierre SIGA y copie el archivo a la carpeta 'data' con el nombre 'siga.db'."
exit 0
