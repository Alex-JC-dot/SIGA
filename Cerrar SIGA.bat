@echo off
rem ======================================================================
rem  Apaga el servidor de SIGA (el programa que usa el puerto 3001).
rem  Los datos ya estan guardados: cada registro se guarda al momento.
rem  Usa PowerShell (Get-NetTCPConnection) para no depender del idioma de
rem  Windows: en espanol "netstat" puede decir ESCUCHANDO en vez de LISTENING.
rem ======================================================================
powershell -NoProfile -Command "$ids = Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; if (-not $ids) { exit 1 }; foreach ($id in $ids) { taskkill /PID $id /T /F | Out-Null }; exit 0"
if errorlevel 1 (
  echo  SIGA no estaba abierto.
) else (
  echo  SIGA se cerro correctamente.
)
if not defined SIGA_SIN_PAUSA timeout /t 3 >nul
