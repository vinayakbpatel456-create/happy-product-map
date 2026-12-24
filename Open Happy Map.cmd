@echo off
rem Double-click to open the Happy Product Map. It has its own address: http://localhost:5520/ (never the portfolio).
curl -s -o nul -m 2 http://localhost:5520/ || start "Happy Product Map server" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\serve.ps1" -Port 5520
timeout /t 2 /nobreak >nul
start "" http://localhost:5520/
