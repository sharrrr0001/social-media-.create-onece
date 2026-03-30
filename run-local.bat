@echo off
setlocal

cd /d "%~dp0"

npm install
echo.
echo Starting Social Agent...
echo.
echo Port auto-detection enabled.
echo Enter OpenAI API key in browser UI after launch.
echo.
npm.cmd start
