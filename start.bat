@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Life needs Node. Get the LTS version from https://nodejs.org, then start this file again.
  echo.
  pause
  exit /b
)
node server.mjs
pause
