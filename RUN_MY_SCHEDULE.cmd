@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22 or later.
  pause
  exit /b 1
)
if not exist node_modules\vite\bin\vite.js (
  call npm.cmd ci
  if errorlevel 1 goto fail
)
if not exist dist\index.html (
  call npm.cmd run build
  if errorlevel 1 goto fail
)
start "" "http://127.0.0.1:4173"
call npm.cmd run preview -- --port 4173 --strictPort
exit /b %errorlevel%
:fail
pause
exit /b 1

