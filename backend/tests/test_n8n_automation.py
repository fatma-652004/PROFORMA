"""Integration tests for /internal/n8n/* (API key auth)."""
from __future__ import annotations

import os

import httpx
import pytest

pytestmark = pytest.mark.integration

EXPORT_PATH = "/internal/n8n/reminders/export"


@pytest.fixture
def n8n_api_key() -> str:
    key = os.getenv("N8N_API_KEY", "").strip()
    if not key:
        pytest.skip("N8N_API_KEY not set — required for n8n automation tests")
    return key


@pytest.fixture
def n8n_headers(n8n_api_key: str) -> dict[str, str]:
    return {"X-API-Key": n8n_api_key}


@pytest.mark.asyncio
async def test_export_reminders_with_api_key(
    client: httpx.AsyncClient, n8n_headers: dict[str, str]
) -> None:
    r = await client.get(EXPORT_PATH, headers=n8n_headers)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list)


@pytest.mark.asyncio
async def test_export_reminders_without_api_key(client: httpx.AsyncClient) -> None:
    r = await client.get(EXPORT_PATH)
    assert r.status_code == 401
