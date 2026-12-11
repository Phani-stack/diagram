@echo off
REM Rebuild the UI and start the server (Windows cmd).
REM Usage:  run.bat
echo Building UI...
pushd client
call npm run build
set CODE=%errorlevel%
popd
if not "%CODE%"=="0" (
  echo Build failed.
  exit /b %CODE%
)
echo Starting server on http://localhost:8000 ...
cd server
python -m uvicorn app.main:app --port 8000
