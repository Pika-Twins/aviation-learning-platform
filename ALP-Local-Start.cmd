@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Aviation Learning Platform - Local Edition

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ALP] Node.js를 찾을 수 없습니다.
  echo [ALP] Node.js 22 이상을 설치한 뒤 다시 실행하세요.
  echo [ALP] 설치 후 PC를 재시작하거나 새 명령 프롬프트를 열어야 할 수 있습니다.
  echo.
  pause
  exit /b 1
)

echo.
echo [ALP] Local Edition을 시작합니다.
echo [ALP] 이 창을 닫으면 로컬 서버가 종료됩니다.
echo.
node scripts\start-alp-local.mjs
set "ALP_EXIT=%ERRORLEVEL%"

if not "%ALP_EXIT%"=="0" (
  echo.
  echo [ALP] 실행 중 오류가 발생했습니다. 위 메시지를 확인하세요.
  pause
)

exit /b %ALP_EXIT%
