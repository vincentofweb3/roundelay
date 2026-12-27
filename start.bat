@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get the LTS version from https://nodejs.org then run this again.
  pause
  exit /b 1
)
if not exist "node_modules\@smartspectra\node-sdk\package.json" (
  echo First run: downloading what Roundelay needs. This can take a while.
  call npm install
  if errorlevel 1 (
    echo Install failed. Check your internet connection, then run start.bat again.
    pause
    exit /b 1
  )
)
call npm start
if errorlevel 1 pause
