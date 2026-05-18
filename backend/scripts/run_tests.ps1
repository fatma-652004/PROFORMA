# Run API integration tests (requires uvicorn on port 8000 and STIP DB).
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$py = Join-Path $root ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) { $py = "python" }

& $py -m pip install -q -r requirements-dev.txt 2>$null

try {
    $null = Invoke-RestMethod -Uri "http://127.0.0.1:8000/" -Method Get -TimeoutSec 3
} catch {
    Write-Host "Starting uvicorn on port 8000..."
    Start-Process -FilePath $py -ArgumentList "-m","uvicorn","main:app","--host","127.0.0.1","--port","8000" -WorkingDirectory $root -WindowStyle Hidden
    Start-Sleep -Seconds 4
}

$env:TEST_API_URL = "http://127.0.0.1:8000"
& $py -m pytest tests/ -v --tb=short @args
exit $LASTEXITCODE
