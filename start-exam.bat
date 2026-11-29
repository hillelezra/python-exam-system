@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ====================================================
echo   Starting Python Exam System on http://localhost:3000
echo ====================================================
start "" "http://localhost:3000/?exam=1"
start "" "http://localhost:3000/teacher.html"
node server.js
pause
