@echo off
title Detener Cadencia
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*cadencia*server.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; Write-Host ('Detenido PID ' + $_.ProcessId) }"
echo Servidor local Cadencia detenido.
timeout /t 2 /nobreak >nul
