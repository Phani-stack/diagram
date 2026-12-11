@echo off
REM Rebuild the UI and start the server (Windows cmd).
REM Usage:  run.bat
echo Building UI...
call npm run build
if errorlevel 1 (
  echo Build failed.
  exit /b %errorlevel%
)
echo Starting server on http://localhost:8000 ...
cd server
python -m uvicorn app.main:app --port 8000
