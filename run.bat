@echo off
REM Start Bus SideSense in development mode from this repository folder.
title Bus SideSense
cd /d "%~dp0"
if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 exit /b 1
)
call npm run dev
