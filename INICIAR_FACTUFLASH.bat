@echo off
title FactuFlash PRO v2.0 - Servidor Local
echo ===================================================
echo   Iniciando FactuFlash PRO en http://localhost:3000
echo ===================================================
if not exist "node_modules" (
    echo Instalando dependencias por primera vez...
    call npm install
)
start "" "http://localhost:3000"
node server.js
pause
