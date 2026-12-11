$ErrorActionPreference = "Stop"
Write-Host "Building UI..." -ForegroundColor Cyan
Push-Location client
npm run build
$code = $LASTEXITCODE
Pop-Location
if ($code -ne 0) { Write-Host "Build failed." -ForegroundColor Red; exit $code }
Write-Host "Starting server on http://localhost:8000 ..." -ForegroundColor Cyan
Set-Location server
python -m uvicorn app.main:app --port 8000
