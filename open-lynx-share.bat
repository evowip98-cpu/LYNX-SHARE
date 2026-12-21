@echo off
setlocal
cd /d "%~dp0"

where py >nul 2>&1
if %errorlevel%==0 (
  start "LYNX SHARE local server" /min py -m http.server 8000 --directory "%~dp0web"
) else (
  where python >nul 2>&1
  if errorlevel 1 (
    echo Python is not installed or is not on PATH.
    echo Install Python 3, then double-click this file again.
    pause
    exit /b 1
  )
  start "LYNX SHARE local server" /min python -m http.server 8000 --directory "%~dp0web"
)

timeout /t 2 /nobreak >nul
start "" "http://localhost:8000/"
echo LYNX SHARE is served at http://localhost:8000/
echo Keep the small server window open while using the app.
