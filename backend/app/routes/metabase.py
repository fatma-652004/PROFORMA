import os
import time
from pathlib import Path

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from pydantic import BaseModel

from app.auth.config import ALGORITHM, SECRET_KEY

_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(_ENV_PATH)

router = APIRouter(prefix="/metabase", tags=["Metabase"])

bearer_scheme = HTTPBearer(auto_error=False)


class MetabaseEmbedTokenResponse(BaseModel):
    token: str
    instanceUrl: str
    dashboardId: int
    expiresIn: int


def _metabase_settings() -> tuple[str, str, int, int]:
    secret = os.getenv("METABASE_SECRET_KEY", "").strip()
    site_url = os.getenv("METABASE_SITE_URL", "http://localhost:3000").rstrip("/")
    dashboard_id = int(os.getenv("METABASE_DASHBOARD_ID", "2"))
    ttl = int(os.getenv("METABASE_TOKEN_TTL_SECONDS", "600"))
    return secret, site_url, dashboard_id, ttl


def _require_dashboard_access(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> None:
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentification requise",
        )
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token invalide",
        )
    role = str(payload.get("role", ""))
    if role not in ("3", "4"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès aux tableaux de bord non autorisé",
        )


@router.get(
    "/embed-token",
    response_model=MetabaseEmbedTokenResponse,
    dependencies=[Depends(_require_dashboard_access)],
)
async def get_metabase_embed_token():
    load_dotenv(_ENV_PATH, override=True)
    secret, site_url, dashboard_id, ttl = _metabase_settings()

    if not secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Metabase embedding non configuré (METABASE_SECRET_KEY manquant)",
        )

    exp = int(time.time()) + ttl
    payload = {
        "resource": {"dashboard": dashboard_id},
        "params": {},
        "exp": exp,
    }
    token = jwt.encode(payload, secret, algorithm="HS256")

    return MetabaseEmbedTokenResponse(
        token=token,
        instanceUrl=site_url,
        dashboardId=dashboard_id,
        expiresIn=ttl,
    )
