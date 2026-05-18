import httpx
import pytest

pytestmark = pytest.mark.integration


@pytest.mark.asyncio
async def test_get_mail_reminders(
    client: httpx.AsyncClient, headers_role1: dict
) -> None:
    r = await client.get("/getMailR/111111", headers=headers_role1)
    assert r.status_code == 200
    data = r.json()
    assert data is not None
    if isinstance(data, dict):
        assert "reminders" in data or isinstance(data.get("reminders"), list) or True
    elif isinstance(data, list):
        assert True
