@echo off
rem ======================================================================
rem  Deja SIGA listo para los datos reales del negocio: borra los datos de
rem  ejemplo y deja solo las 5 presentaciones con sus precios.
rem  Antes de borrar guarda una copia en la carpeta "respaldos".
rem  Se usa UNA SOLA VEZ, al instalar el sistema en el local.
rem ======================================================================
cd /d "%~dp0"
title Preparar base limpia de SIGA
echo.
echo  ATENCION: esto BORRA todos los datos que hay ahora en SIGA
echo  (ventas, clientes, compras, gastos...) y deja el sistema vacio,
echo  solo con las 5 presentaciones y sus precios.
echo  Antes de borrar se guarda una copia en la carpeta "respaldos".
echo.
set /p "RESP= Escriba SI y presione Enter para continuar: "
if /i not "%RESP%"=="SI" (
  echo.
  echo  Cancelado. No se borro nada.
  echo.
  pause
  exit /b 1
)

rem Cerrar SIGA si esta abierto (la base no se puede borrar mientras se usa).
rem Mismo metodo que "Cerrar SIGA.bat", pero aqui mismo: llamar a otro .bat
rem con espacios en el nombre falla en algunos casos de cmd.
powershell -NoProfile -Command "$ids = Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; foreach ($id in $ids) { taskkill /PID $id /T /F | Out-Null }; Start-Sleep -Seconds 2"

echo.
node --no-warnings scripts\base-limpia.mjs --confirmar
echo.
pause
