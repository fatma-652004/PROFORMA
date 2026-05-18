from dataclasses import dataclass

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.auth.config import ALGORITHM, SECRET_KEY
from app.database import AsyncSessionLocal
from app.db_models import F001, F004, F008, Participate

bearer_scheme = HTTPBearer(auto_error=False)

F008_ALLOWED_ROLES = frozenset({"2", "3", "4"})
MANAGEMENT_ROLES = frozenset({"3", "4"})


@dataclass
class CurrentUser:
    id_emp: str
    role: str
    email: str | None = None


def require_management_role(user: CurrentUser) -> None:
    if user.role not in MANAGEMENT_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé à l'équipe de gestion des formations",
        )


def require_self_or_management(emp_id: str, user: CurrentUser) -> None:
    if user.id_emp != emp_id and user.role not in MANAGEMENT_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès non autorisé",
        )


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> CurrentUser:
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
    id_emp = payload.get("id")
    role = str(payload.get("role", ""))
    if not id_emp:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token invalide",
        )
    return CurrentUser(id_emp=str(id_emp), role=role, email=payload.get("email"))


async def require_f008_access(
    id_f008: str,
    session: AsyncSession,
    user: CurrentUser,
) -> Participate:
    """F008 is filled by superiors / management, not the training participant."""
    if user.role == "1":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Le formulaire F008 est réservé au supérieur hiérarchique",
        )

    f8 = (
        await session.execute(select(F008).where(F008.id_f008 == id_f008))
    ).scalar_one_or_none()
    if not f8:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formulaire F008 non trouvée",
        )

    part = (
        await session.execute(
            select(Participate).where(Participate.id_participation == f8.id_participation)
        )
    ).scalar_one_or_none()
    if not part:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Participation non trouvée",
        )

    if part.id_emp == user.id_emp:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Le participant ne peut pas remplir le formulaire F008",
        )

    if user.role not in F008_ALLOWED_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès au formulaire F008 non autorisé",
        )

    return part


async def require_f004_participant_access(
    id_f004: str,
    session: AsyncSession,
    user: CurrentUser,
) -> tuple[F004, Participate]:
    """Participant fills F004 when status1=0."""
    f4 = (
        await session.execute(select(F004).where(F004.id_f004 == id_f004))
    ).scalar_one_or_none()
    if not f4:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formulaire F004 introuvable",
        )
    if f4.status1 == 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="La partie participant est déjà soumise",
        )

    part = (
        await session.execute(
            select(Participate).where(Participate.id_participation == f4.id_participation)
        )
    ).scalar_one_or_none()
    if not part:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Participation non trouvée",
        )
    if part.id_emp != user.id_emp:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seul le participant peut remplir cette étape",
        )
    return f4, part


async def require_f004_superior_access(
    id_f004: str,
    session: AsyncSession,
    user: CurrentUser,
) -> tuple[F004, Participate]:
    """Superior fills F004 when status1=1 and status2=0."""
    if user.role == "1":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Le supérieur hiérarchique doit compléter cette étape",
        )

    f4 = (
        await session.execute(select(F004).where(F004.id_f004 == id_f004))
    ).scalar_one_or_none()
    if not f4:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formulaire F004 introuvable",
        )
    if f4.status1 != 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="La partie participant doit être soumise d'abord",
        )
    if f4.status2 == 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Formulaire F004 déjà soumis par le supérieur",
        )

    part = (
        await session.execute(
            select(Participate).where(Participate.id_participation == f4.id_participation)
        )
    ).scalar_one_or_none()
    if not part:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Participation non trouvée",
        )
    if part.id_superior != user.id_emp and user.role not in F008_ALLOWED_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seul le supérieur hiérarchique peut remplir cette étape",
        )
    return f4, part


async def require_f004_read_access(
    id_f004: str,
    session: AsyncSession,
    user: CurrentUser,
) -> tuple[F004, Participate]:
    """Read participant/superior responses (fill prefill or HR consultation)."""
    f4 = (
        await session.execute(select(F004).where(F004.id_f004 == id_f004))
    ).scalar_one_or_none()
    if not f4:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formulaire F004 introuvable",
        )

    part = (
        await session.execute(
            select(Participate).where(Participate.id_participation == f4.id_participation)
        )
    ).scalar_one_or_none()
    if not part:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Participation non trouvée",
        )

    if user.role in MANAGEMENT_ROLES or user.role in F008_ALLOWED_ROLES:
        return f4, part
    if part.id_emp == user.id_emp or part.id_superior == user.id_emp:
        return f4, part

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Accès au formulaire F004 non autorisé",
    )


async def require_f001_read_access(
    id_f001: str,
    session: AsyncSession,
    user: CurrentUser,
) -> F001:
    f1 = (
        await session.execute(
            select(F001)
            .options(selectinload(F001.training_suggestions))
            .where(F001.id_f001 == id_f001)
        )
    ).scalar_one_or_none()
    if not f1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formulaire F001 non trouvée",
        )
    if user.role in MANAGEMENT_ROLES or f1.id_emp == user.id_emp:
        return f1
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Accès au formulaire F001 non autorisé",
    )


async def require_f001_director_access(
    id_f001: str,
    session: AsyncSession,
    user: CurrentUser,
) -> F001:
    if user.role == "1":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Le formulaire F001 est réservé au directeur",
        )
    f1 = (
        await session.execute(select(F001).where(F001.id_f001 == id_f001))
    ).scalar_one_or_none()
    if not f1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formulaire F001 non trouvée",
        )
    if f1.id_emp != user.id_emp and user.role not in F008_ALLOWED_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès au formulaire F001 non autorisé",
        )
    return f1
