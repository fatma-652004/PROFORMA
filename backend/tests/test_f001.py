import httpx
import pytest

pytestmark = pytest.mark.integration


@pytest.mark.asyncio
async def test_mine_as_director(client: httpx.AsyncClient, headers_role2: dict) -> None:
    r = await client.get("/f001/mine", headers=headers_role2)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


@pytest.mark.asyncio
async def test_get_f1_reminders_not_captured_by_id_route(
    client: httpx.AsyncClient, headers_role4: dict
) -> None:
    r = await client.get("/f001/get_f1_reminders", headers=headers_role4)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


@pytest.mark.asyncio
async def test_treated_patch_as_rh(client: httpx.AsyncClient, headers_role4: dict) -> None:
    list_r = await client.get("/f001/get_f1_reminders", headers=headers_role4)
    assert list_r.status_code == 200
    pending = [f for f in list_r.json() if f.get("f1_status") == 1]
    if not pending:
        pytest.skip("No pending F001 for RH review")
    id_f001 = pending[0]["id_f001"]
    r = await client.patch(
        f"/f001/{id_f001}/treated",
        headers={**headers_role4, "Content-Type": "application/json"},
        json={"f1_status": 2, "superior_notice": "pytest accept"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body.get("f1_status") == 2 or body.get("treated") is True
