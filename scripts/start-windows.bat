@echo off
setlocal
cd /d "%~dp0.."

where node >nul 2>nul
if errorlevel 1 (
  echo [Netvoy] Node.js not found. Please install Node.js 20+ from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [Netvoy] Installing dependencies...
  call npm install
  if errorlevel 1 exit /b 1
)

if not exist ".next" (
  echo [Netvoy] Building production app...
  call npm run build
  if errorlevel 1 exit /b 1
)

echo [Netvoy] Starting server on http://0.0.0.0:3000 ...
node node_modules\next\dist\bin\next start -H 0.0.0.0 -p 3000
