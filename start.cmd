@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 需要 Node.js 22 或更高版本。请先安装 Node.js，再重新运行。
  pause
  exit /b 1
)
node server.mjs %*
if errorlevel 1 pause
