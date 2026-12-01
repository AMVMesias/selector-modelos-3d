@echo off
cd /d "%~dp0"
echo Iniciando Selector de Modelos 3D en http://localhost:4175 ...
start "" "http://localhost:4175"
node server.js
pause
