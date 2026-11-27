@echo off
chcp 65001 >nul
cd /d "%~dp0"
start "" http://localhost:4777
node server.js
