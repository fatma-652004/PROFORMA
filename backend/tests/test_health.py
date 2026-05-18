import httpx
import pytest

from tests.conftest import BASE_URL

pytestmark = pytest.mark.integration


@pytest.mark.asyncio
async def test_api_root(api_available: None) -> None:
    async with httpx.AsyncClient(base_url=BASE_URL, timeout=10.0) as client:
        r = await client.get("/")
    assert r.status_code == 200
    assert "message" in r.json()
