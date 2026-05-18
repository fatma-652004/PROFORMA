import httpx
import pytest

pytestmark = pytest.mark.integration


@pytest.mark.asyncio
async def test_list_formulaires_rh(client: httpx.AsyncClient, headers_role4: dict) -> None:
    r = await client.get("/formulaires/", headers=headers_role4)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


@pytest.mark.asyncio
async def test_export_csv_rh(client: httpx.AsyncClient, headers_role4: dict) -> None:
    r = await client.get("/formulaires/export_csv", headers=headers_role4)
    assert r.status_code == 200
    assert "text/csv" in r.headers.get("content-type", "")
    assert len(r.text) >= 0


@pytest.mark.asyncio
async def test_formulaires_forbidden_participant(
    client: httpx.AsyncClient, headers_role1: dict
) -> None:
    r = await client.get("/formulaires/", headers=headers_role1)
    assert r.status_code == 403
