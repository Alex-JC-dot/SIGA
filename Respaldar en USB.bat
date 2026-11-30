@echo off
rem ======================================================================
rem  Copia de seguridad de SIGA en la memoria USB (hacerlo cada semana).
rem  Se puede hacer con el sistema abierto: no interrumpe nada.
rem ======================================================================
chcp 65001 >nul
cd /d "%~dp0"
title Respaldo de SIGA
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\respaldo-usb.ps1" %*
echo.
if not defined SIGA_SIN_PAUSA pause
