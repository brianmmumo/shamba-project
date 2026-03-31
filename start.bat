@echo off
title Shamba Irrigation Scheduler Server
color 0A

echo.
echo ========================================
echo    🌱 SHAMBA IRRIGATION SCHEDULER
echo ========================================
echo.

echo Checking if port 5000 is in use...
netstat -ano | findstr :5000 >nul
if %errorlevel% equ 0 (
    echo Port 5000 is in use. Trying port 5001...
    set PORT=5001
) else (
    set PORT=5000
)

echo Starting server on port %PORT%...
echo.
echo Server will run at: http://localhost:%PORT%
echo Press Ctrl+C to stop the server
echo.

node server.js

pause