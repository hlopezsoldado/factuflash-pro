#!/bin/bash
cd "$(dirname "$0")"
echo "==================================================="
echo "  Iniciando FactuFlash PRO en http://localhost:3000"
echo "==================================================="
if [ ! -d "node_modules" ]; then
    echo "Instalando dependencias por primera vez..."
    npm install
fi
(sleep 2 && (open "http://localhost:3000" 2>/dev/null || xdg-open "http://localhost:3000" 2>/dev/null)) &
node server.js
