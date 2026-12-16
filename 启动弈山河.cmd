@echo off
setlocal
cd /d "%~dp0"
if exist "runtime\node.exe" (
  "runtime\node.exe" scripts\serve.mjs --open
  if errorlevel 1 pause
  exit /b
)
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24 or newer and try again.
  pause
  exit /b 1
)
node scripts/serve.mjs --open
if errorlevel 1 pause
