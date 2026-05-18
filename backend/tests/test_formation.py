import httpx
import pytest

pytestmark = pytest.mark.integration


@pytest.mark.asyncio
async def test_formation_list_gestion(
    client: httpx.AsyncClient, headers_role3: dict
) -> None:
    r = await client.get("/formation/", headers=headers_role3)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


@pytest.mark.asyncio
async def test_plan_formation_participant(
    client: httpx.AsyncClient, headers_role1: dict
) -> None:
    r = await client.get(
        "/participation/plan_formation/111111", headers=headers_role1
    )
    assert r.status_code == 200
    assert isinstance(r.json(), list)
