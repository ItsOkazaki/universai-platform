@echo off
REM Sa6i AI deploy: unzip sa6i-ai-ui-v7.zip into C:\Users\mostapha\sa6i-ai first, then run this.
REM Usage: deploy.bat "optional commit message"
setlocal enabledelayedexpansion
cd /d C:\Users\mostapha\sa6i-ai

where git >nul 2>nul
if errorlevel 1 (
  echo [X] git was not found in PATH. Install Git for Windows or add it to PATH.
  pause & exit /b 1
)
if not exist api\chat.js (
  echo [X] api\chat.js is missing. Unzip sa6i-ai-ui-v7.zip into this folder first.
  pause & exit /b 1
)
if not exist index.html (
  echo [X] index.html is missing. Unzip sa6i-ai-ui-v7.zip into this folder first.
  pause & exit /b 1
)

set MSG=%~1
if "%MSG%"=="" set MSG=Sa6i AI update

echo [1/4] Staging files...
git add -A

echo [2/4] Committing...
git commit -m "%MSG%"
if errorlevel 1 echo     (nothing new to commit, continuing)

echo [3/4] Pushing to GitHub main...
git push origin main
if errorlevel 1 (
  echo [X] Push failed. Run: git pull --rebase origin main   then try again.
  pause & exit /b 1
)

echo [4/4] Triggering the Vercel deploy hook...
curl -s -X POST "https://api.vercel.com/v1/integrations/deploy/prj_zIGv5ZzLYGgrmQpmU0TDrT7IUA2n/g76RgPhenX"
echo.
echo Done. Live in about 30 seconds: https://sa6i-ai.vercel.app
echo Check the build here: https://vercel.com/mostapha7/sa6i-ai/deployments
pause
endlocal
