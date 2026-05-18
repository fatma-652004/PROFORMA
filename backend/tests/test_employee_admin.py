import httpx
import pytest

pytestmark = pytest.mark.integration

TEST_EMP_ID = "TST-999991"


@pytest.mark.asyncio
async def test_admin_list_rh(client: httpx.AsyncClient, headers_role4: dict) -> None:
    r = await client.get("/employee/admin/list", headers=headers_role4)
    assert r.status_code == 200
    assert isinstance(r.json(), list)


@pytest.mark.asyncio
async def test_admin_list_forbidden_participant(
    client: httpx.AsyncClient, headers_role1: dict
) -> None:
    r = await client.get("/employee/admin/list", headers=headers_role1)
    assert r.status_code == 403


@pytest.mark.asyncio
async def test_admin_crud_lifecycle(
    client: httpx.AsyncClient, headers_role4: dict
) -> None:
    h = {**headers_role4, "Content-Type": "application/json"}

    create_r = await client.post(
        "/employee/admin",
        headers=h,
        json={
            "id_emp": TEST_EMP_ID,
            "name_emp": "Pytest Temp",
            "occupation": "Test",
        },
    )
    if create_r.status_code == 409:
        await client.delete(f"/employee/admin/{TEST_EMP_ID}", headers=headers_role4)
        create_r = await client.post(
            "/employee/admin",
            headers=h,
            json={
                "id_emp": TEST_EMP_ID,
                "name_emp": "Pytest Temp",
                "occupation": "Test",
            },
        )
    assert create_r.status_code == 201

    patch_r = await client.patch(
        f"/employee/admin/{TEST_EMP_ID}",
        headers=h,
        json={"name_emp": "Pytest Updated"},
    )
    assert patch_r.status_code == 200
    assert patch_r.json()["name_emp"] == "Pytest Updated"

    delete_r = await client.delete(
        f"/employee/admin/{TEST_EMP_ID}", headers=headers_role4
    )
    assert delete_r.status_code == 204
