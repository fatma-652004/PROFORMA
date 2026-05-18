# Testing STIP (fatmapfe)

## Prerequisites

1. PostgreSQL database **STIP** with seed data:
   - Run [`backend/scripts/seed_role_tables.sql`](backend/scripts/seed_role_tables.sql) in pgAdmin.
   - Create **profiles** for matricules `111111`–`444444` via the app signup flow (or existing accounts).
2. [`backend/.env`](backend/.env) with valid `DATABASE_URL`.

## API tests (pytest)

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt -r requirements-dev.txt

# Terminal 1 — API
uvicorn main:app --host 127.0.0.1 --port 8000

# Terminal 2 — tests
$env:TEST_API_URL = "http://127.0.0.1:8000"
pytest tests/ -v -m "integration and not external"
```

Or use the helper script:

```powershell
.\scripts\run_tests.ps1
```

Optional external tests (Metabase, ML CSV):

```powershell
pytest tests/ -v -m external
```

## E2E tests (Playwright)

```powershell
# API must be running on port 8000 (see above)

cd frontend
npm install
npx playwright install chromium

npm run test:e2e
```

JWT tokens for E2E are generated via [`backend/scripts/gen_e2e_tokens.py`](backend/scripts/gen_e2e_tokens.py) (requires backend venv).

Copy [`frontend/.env.test.example`](frontend/.env.test.example) to `.env.test` if you need a custom API URL.

## CI

GitHub Actions workflow [`.github/workflows/test.yml`](.github/workflows/test.yml) runs pytest and Playwright on push/PR (integration tests against a Postgres service).

## Test users (JWT / manual login)

| Matricule | Role | Typical use |
|-----------|------|-------------|
| 111111 | 1 Participant | Convocations, F004 |
| 222222 | 2 Directeur | Mes F001, F008 |
| 333333 | 3 Gestion | Gestion convocations, formation |
| 444444 | 4 RH | Gestion formulaires, employés, consultation F001 |
