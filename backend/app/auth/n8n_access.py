import os

from fastapi import Header, HTTPException, status


def require_n8n_api_key(x_api_key: str | None = Header(None, alias="X-API-Key")) -> None:
    expected = os.getenv("N8N_API_KEY", "").strip()
    if not expected or x_api_key != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API key",
        )