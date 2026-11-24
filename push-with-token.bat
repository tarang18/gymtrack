@echo off
echo ========================================================
echo       Push GymTrack to GitHub (tarang18)
echo ========================================================
echo.
if "%~1"=="" (
  set /p GHTOKEN="Enter your GitHub Personal Access Token: "
) else (
  set GHTOKEN=%~1
)

if "%GHTOKEN%"=="" (
  echo Error: Token cannot be empty.
  pause
  exit /b 1
)

echo Pushing commits to https://github.com/tarang18/gymtrack.git ...
git push https://%GHTOKEN%@github.com/tarang18/gymtrack.git main

echo.
if %ERRORLEVEL% EQU 0 (
  echo ========================================================
  echo SUCCESS! Pushed to https://github.com/tarang18/gymtrack
  echo ========================================================
) else (
  echo Push failed. Please verify your token has 'repo' scope.
)
echo.
pause
