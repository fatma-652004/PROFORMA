"""Shared pytest fixtures for STIP API integration tests."""
from __future__ import annotations

import os
import sys
from pathlib import Path

import httpx
import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.routes.employee import jwt_token  # noqa: E402

BASE_URL = os.getenv("TEST_API_URL", "http://127.0.0.1:8000").rstrip("/")

pytestmark = pytest.mark.integration


@pytest.fixture(scope="session")
def api_available() -> None:
    """Fail fast if the API is not running."""
    try:
        r = httpx.get(f"{BASE_URL}/", timeout=5.0)
        r.raise_for_status()
    except (httpx.HTTPError, OSError) as exc:
        pytest.skip(
            f"API not reachable at {BASE_URL} — start uvicorn main:app --port 8000 ({exc})"
        )


@pytest.fixture
async def client(api_available: None) -> httpx.AsyncClient:
    async with httpx.AsyncClient(base_url=BASE_URL, timeout=30.0) as c:
        yield c


def _auth_header(role: str) -> dict[str, str]:
    users = {
        "1": ("111111", "1", "test11@gmail.com"),
        "2": ("222222", "2", "test22@gmail.com"),
        "3": ("333333", "3", "test33@gmail.com"),
        "4": ("444444", "4", "test44@gmail.com"),
    }
    id_emp, role_emp, email = users[role]
    token = jwt_token(id_emp, role_emp, email).access_token
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def headers_role1() -> dict[str, str]:
    return _auth_header("1")


@pytest.fixture
def headers_role2() -> dict[str, str]:
    return _auth_header("2")


@pytest.fixture
def headers_role3() -> dict[str, str]:
    return _auth_header("3")


@pytest.fixture
def headers_role4() -> dict[str, str]:
    return _auth_header("4")
