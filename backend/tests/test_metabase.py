import os

import httpx
import pytest

pytestmark = [pytest.mark.integration, pytest.mark.external]


@pytest.mark.asyncio
async def test_embed_token_role4(client: httpx.AsyncClient, headers_role4: dict) -> None:
    if not os.getenv("METABASE_SECRET_KEY", "").strip():
        pytest.skip("METABASE_SECRET_KEY not configured")
    r = await client.get("/metabase/embed-token", headers=headers_role4)
    assert r.status_code == 200
    body = r.json()
    assert "token" in body
    assert "instanceUrl" in body


@pytest.mark.asyncio
async def test_embed_token_forbidden_participant(
    client: httpx.AsyncClient, headers_role1: dict
) -> None:
    r = await client.get("/metabase/embed-token", headers=headers_role1)
    assert r.status_code == 403
