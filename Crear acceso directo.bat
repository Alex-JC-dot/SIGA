@echo off
rem ======================================================================
rem  Crea en el escritorio los accesos directos:
rem    - "SIGA"                   abre el sistema (con el icono de la gota)
rem    - "Respaldar SIGA en USB"  copia de seguridad en la memoria USB
rem  Se ejecuta una sola vez al instalar el sistema en el equipo.
rem ======================================================================
chcp 65001 >nul
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$dir = (Get-Location).Path;" ^
  "$escritorio = [Environment]::GetFolderPath('Desktop');" ^
  "$sh = New-Object -ComObject WScript.Shell;" ^
  "$a = $sh.CreateShortcut((Join-Path $escritorio 'SIGA.lnk'));" ^
  "$a.TargetPath = (Join-Path $dir 'Iniciar SIGA.bat'); $a.WorkingDirectory = $dir;" ^
  "$a.IconLocation = (Join-Path $dir 'instalacion\siga.ico'); $a.WindowStyle = 7;" ^
  "$a.Description = 'SIGA - Sistema de Gestion de Alcohol 96'; $a.Save();" ^
  "$b = $sh.CreateShortcut((Join-Path $escritorio 'Respaldar SIGA en USB.lnk'));" ^
  "$b.TargetPath = (Join-Path $dir 'Respaldar en USB.bat'); $b.WorkingDirectory = $dir;" ^
  "$b.IconLocation = (Join-Path $dir 'instalacion\siga.ico'); $b.Description = 'Copia de seguridad de SIGA en la memoria USB'; $b.Save();" ^
  "Write-Host ('  Accesos directos creados en: ' + $escritorio)"
if errorlevel 1 (
  echo  No se pudieron crear los accesos directos.
) else (
  echo  Ya puede abrir SIGA desde el escritorio con doble clic en "SIGA".
)
echo.
if not defined SIGA_SIN_PAUSA pause
