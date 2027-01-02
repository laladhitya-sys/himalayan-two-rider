@echo off
cd /d "%~dp0"
if not exist "%~dp0Himalayan Server for Two.exe" (
  echo The game server is missing. Keep all game files together.
  pause
  exit /b 1
)
title Himalayan Expeditions Multiplayer
"%~dp0Himalayan Server for Two.exe"
echo.
echo The game server has stopped.
pause
