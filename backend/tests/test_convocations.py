import httpx
import pytest

pytestmark = pytest.mark.integration


@pytest.mark.asyncio
async def test_get_all_as_rh(client: httpx.AsyncClient, headers_role4: dict) -> None:
    r = await client.get("/training-invitations/get_all", headers=headers_role4)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


@pytest.mark.asyncio
async def test_get_all_forbidden_for_participant(
    client: httpx.AsyncClient, headers_role1: dict
) -> None:
    r = await client.get("/training-invitations/get_all", headers=headers_role1)
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_participant_list_invitations(
    client: httpx.AsyncClient, headers_role1: dict
) -> None:
    r = await client.get(
        "/training-invitations/get_training_invitations/111111",
        headers=headers_role1,
    )
    assert r.status_code == 200
    assert isinstance(r.json(), list)


@pytest.mark.asyncio
async def test_rh_status_patch(client: httpx.AsyncClient, headers_role4: dict) -> None:
    all_r = await client.get("/training-invitations/get_all", headers=headers_role4)
    assert all_r.status_code == 200
    items = all_r.json()
    if not items:
        pytest.skip("No invitations in database")
    inv_id = items[0]["id_training_invitation"]
    r = await client.patch(
        f"/training-invitations/{inv_id}/status",
        headers={**headers_role4, "Content-Type": "application/json"},
        json={"invitation_status": "pending"},
    )
    assert r.status_code == 200
    assert r.json()["invitation_status"] == "pending"


@pytest.mark.asyncio
async def test_rh_cannot_use_decision_endpoint(
    client: httpx.AsyncClient, headers_role4: dict
) -> None:
    all_r = await client.get("/training-invitations/get_all", headers=headers_role4)
    items = all_r.json()
    if not items:
        pytest.skip("No invitations in database")
    inv_id = items[0]["id_training_invitation"]
    r = await client.patch(
        f"/training-invitations/decision/{inv_id}",
        headers={**headers_role4, "Content-Type": "application/json"},
        json={"decision": "accepted"},
    )
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_decision_missing_invitation(
    client: httpx.AsyncClient, headers_role1: dict
) -> None:
    r = await client.patch(
        "/training-invitations/decision/nonexistent-invitation-id",
        headers={**headers_role1, "Content-Type": "application/json"},
        json={"decision": "accepted"},
    )
    assert r.status_code == 404
