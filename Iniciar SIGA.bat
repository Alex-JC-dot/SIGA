@echo off
rem ======================================================================
rem  SIGA - Sistema de Gestion de Alcohol 96
rem  Doble clic para abrir el sistema.
rem    1. Revisa que Node.js este instalado.
rem    2. La primera vez instala las dependencias (necesita internet).
rem    3. Si el codigo cambio (por ejemplo despues de "git pull"), vuelve a compilar.
rem    4. Arranca el servidor en una ventana minimizada y abre SIGA como programa.
rem  Para apagarlo: "Cerrar SIGA.bat" (o cerrar la ventana minimizada "SIGA - servidor").
rem ======================================================================
chcp 65001 >nul
cd /d "%~dp0"
title Iniciando SIGA...
set "URL=http://localhost:3001"

rem --- Si ya esta abierto, solo se muestra la ventana -------------------
call :responde
if not errorlevel 1 goto abrir

rem --- 1. Node.js ----------------------------------------------------
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  No se encontro Node.js en este equipo.
  echo  Instalelo desde https://nodejs.org  ^(version 20 o superior^) y vuelva a abrir SIGA.
  echo.
  pause
  exit /b 1
)

rem --- 2. Dependencias (solo la primera vez) ------------------------
if not exist "node_modules\" (
  echo  Primera vez: instalando lo necesario, puede tardar unos minutos...
  call npm install
  if errorlevel 1 (
    echo  No se pudo instalar. Revise la conexion a internet y vuelva a intentar.
    pause
    exit /b 1
  )
)

rem --- 3. Compilar si no hay version final o si el codigo es mas nuevo ---
powershell -NoProfile -Command "$b='.next\BUILD_ID'; if (-not (Test-Path $b)) { exit 1 }; $t=(Get-Item $b).LastWriteTime; $nuevos = Get-ChildItem src,public,package.json,next.config.ts -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -gt $t }; if ($nuevos) { exit 1 } else { exit 0 }"
if errorlevel 1 (
  echo  Preparando la version final del sistema, puede tardar un minuto...
  call npm run build
  if errorlevel 1 (
    echo  Hubo un error al preparar el sistema.
    pause
    exit /b 1
  )
)

rem --- 4. Arrancar el servidor y esperar a que responda --------------
echo  Abriendo SIGA...
start "SIGA - servidor (no cerrar)" /min cmd /c "npm start"
powershell -NoProfile -Command "for ($i=0; $i -lt 90; $i++) { try { Invoke-WebRequest -UseBasicParsing '%URL%/api/productos' -TimeoutSec 2 | Out-Null; exit 0 } catch { Start-Sleep -Seconds 1 } }; exit 1"
if errorlevel 1 (
  echo  El sistema no respondio. Revise la ventana "SIGA - servidor".
  pause
  exit /b 1
)

:abrir
rem Para pruebas automaticas: no abrir ventana
if defined SIGA_SIN_VENTANA exit /b 0

rem --- Abrir como programa (sin barra del navegador): Edge, si no Chrome, si no el navegador por defecto
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%EDGE%" (
  start "" "%EDGE%" --app=%URL% --window-size=1440,900
) else if exist "%CHROME%" (
  start "" "%CHROME%" --app=%URL% --window-size=1440,900
) else (
  start "" %URL%
)
exit /b 0

rem --- ¿El servidor ya responde? (errorlevel 0 = si) -----------------
:responde
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing '%URL%/api/productos' -TimeoutSec 2 | Out-Null; exit 0 } catch { exit 1 }"
exit /b %errorlevel%
