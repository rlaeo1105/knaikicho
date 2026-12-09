@echo off
title Sagyu Helper Launcher
cd /d "%~dp0"

echo ==================================================
echo   Sagyu Helper - Public Regulation Assistant
echo ==================================================
echo.

where node > nul 2>&1
if errorlevel 1 goto NO_NODE

if exist "node_modules" goto CHECK_PORT
echo [1/2] Installing dependencies on first run...
call npm install
if errorlevel 1 goto INSTALL_ERR
echo.

:CHECK_PORT
netstat -ano | findstr ":3000 " | findstr "LISTENING" > nul 2>&1
if not errorlevel 1 goto ALREADY_RUNNING

echo [START] Starting local server... Browser will open shortly.
echo         Close this window or press Ctrl+C to stop the server.
echo.
start /b "" cmd /c "timeout /t 3 /nobreak > nul & powershell -NoProfile -Command Start-Process 'http://localhost:3000'"
call npm run dev
pause
exit /b 0

:ALREADY_RUNNING
echo [INFO] Server is already running on port 3000.
echo [INFO] Opening http://localhost:3000 in your browser...
powershell -NoProfile -Command "Start-Process 'http://localhost:3000'"
echo.
echo If the browser did not open, visit: http://localhost:3000
timeout /t 3 /nobreak > nul
exit /b 0

:NO_NODE
echo [ERROR] Node.js is not installed.
echo Please install Node.js LTS from https://nodejs.org
echo.
pause
exit /b 1

:INSTALL_ERR
echo [ERROR] npm install failed.
echo.
pause
exit /b 1