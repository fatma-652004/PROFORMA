# Run after STIP database exists in pgAdmin.
# Usage: .\setup_local.ps1 -Password "your_pgadmin_password"
param(
    [Parameter(Mandatory = $true)]
    [string]$Password
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$py = "C:\Python312\python.exe"
if (-not (Test-Path $py)) { $py = "python" }

@"
DATABASE_URL=postgresql+asyncpg://postgres:$Password@localhost:5432/STIP
"@ | Set-Content -Path (Join-Path $root ".env") -Encoding UTF8
Write-Host "Created .env"

if (Test-Path (Join-Path $root ".venv\Scripts\python.exe")) {
    $py = Join-Path $root ".venv\Scripts\python.exe"
} else {
    & $py -m venv (Join-Path $root ".venv")
    $py = Join-Path $root ".venv\Scripts\python.exe"
}

& $py -m pip install -q fastapi "uvicorn[standard]" sqlalchemy asyncpg "pydantic[email]" python-jose "passlib[bcrypt]" python-dateutil python-dotenv

& $py (Join-Path $root "scripts\ensure_stip_db.py")
& $py (Join-Path $root "scripts\seed_employee.py")

Write-Host ""
Write-Host "Next:"
Write-Host "  cd $root"
Write-Host "  .\.venv\Scripts\Activate.ps1"
Write-Host "  uvicorn main:app --reload --port 8000"
Write-Host ""
Write-Host "Then sign up at http://localhost:5173 with employee ID EMP001"
