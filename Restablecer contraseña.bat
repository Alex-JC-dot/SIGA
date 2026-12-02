@echo off
rem ======================================================================
rem  Para cuando se olvida la contrasena de SIGA: la borra para crear otra.
rem  Los datos del negocio (ventas, clientes, inventario...) NO se borran.
rem ======================================================================
cd /d "%~dp0"
title Restablecer contrasena de SIGA
echo.
echo  Esto borra la contrasena de SIGA para poder crear una nueva.
echo  Los datos del negocio NO se borran.
echo.
set /p "RESP= Escriba SI y presione Enter para continuar: "
if /i not "%RESP%"=="SI" (
  echo.
  echo  Cancelado. No se cambio nada.
  echo.
  pause
  exit /b 1
)
echo.
node --no-warnings scripts\restablecer-acceso.mjs --confirmar
echo.
pause
