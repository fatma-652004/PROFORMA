import os
from pathlib import Path

import httpx
import pytest

pytestmark = [pytest.mark.integration, pytest.mark.external]


@pytest.mark.asyncio
async def test_ml_recommend(client: httpx.AsyncClient, headers_role2: dict) -> None:
    path = os.getenv("RECO_INPUT_PATH", "")
    if not path or not Path(path).is_file():
        pytest.skip("RECO_INPUT_PATH CSV not available")
    r = await client.post(
        "/ml/recommend",
        headers={**headers_role2, "Content-Type": "application/json"},
        json={
            "name_emp": "Bob Directeur",
            "id_department": "1",
            "occupation": "Directeur",
        },
    )
    if r.status_code == 404:
        pytest.skip("Employee/department not found for ML test data")
    assert r.status_code == 200
    body = r.json()
    assert "recommendations" in body
