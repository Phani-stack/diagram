# Rebuild the UI and start the server (Windows PowerShell).
# Usage:  .\run.ps1
$ErrorActionPreference = "Stop"

Write-Host "Building UI..." -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { Write-Host "Build failed." -ForegroundColor Red; exit $LASTEXITCODE }

Write-Host "Starting server on http://localhost:8000 ..." -ForegroundColor Cyan
Set-Location server
python -m uvicorn app.main:app --port 8000
