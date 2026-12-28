@echo off
setlocal enabledelayedexpansion
title Cadencia - Sistema Operativo Kanban
cd /d "%~dp0"

set "NODE_EXE=%~dp0.runtime\node\node.exe"
if not exist "%NODE_EXE%" (
  where node >nul 2>nul
  if %errorlevel%==0 (
    set "NODE_EXE=node"
  ) else (
    echo [ERROR] No se encontro Node.js en .runtime\node\node.exe ni en PATH.
    pause
    exit /b 1
  )
)

set "PORT=4173"
set "URL=http://127.0.0.1:%PORT%"

REM Comprobar si ya esta corriendo
powershell -NoProfile -Command "try { Invoke-RestMethod -Uri '%URL%/api/health' -TimeoutSec 1 | Out-Null; exit 0 } catch { exit 1 }"
if %errorlevel% neq 0 (
  echo Iniciando servidor local Cadencia en %URL% ...
  start "Cadencia Server" /min cmd /c ""%NODE_EXE%" "%~dp0server.mjs""
  timeout /t 2 /nobreak >nul
)

REM Abrir en modo aplicacion de escritorio independiente (Edge o Chrome)
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
set "EDGE64=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"

if exist "%EDGE%" (
  start "" "%EDGE%" --app=%URL% --window-size=1480,920
) else if exist "%EDGE64%" (
  start "" "%EDGE64%" --app=%URL% --window-size=1480,920
) else if exist "%CHROME%" (
  start "" "%CHROME%" --app=%URL% --window-size=1480,920
) else (
  start "" "%URL%"
)

exit /b 0
