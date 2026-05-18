from datetime import date
from typing import List
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db_models import Employee, F001, TrainingSuggestion
from app.dependencies import (
    CurrentUser,
    get_current_user,
    get_db,
    require_f001_director_access,
    require_f001_read_access,
)
from app.models.f1Mod import (
    F001Create,
    F001ListItem,
    F001SubmitUpdate,
    F001TreatedUpdate,
    F1_STATUS_ACCEPTED_RH,
    F1_STATUS_PENDING_RH,
    F1_STATUS_REJECTED_RH,
    SuggestionAcceptanceUpdate,
    f111,
    f1Response,
)

router = APIRouter(prefix="/f001", tags=["f001"])

DEFAULT_NATUTE = "NAT01"


def _f001_load_options():
    return (
        selectinload(F001.training_suggestions),
        selectinload(F001.employee).selectinload(Employee.department),
    )


async def _load_f001_full(session: AsyncSession, id_f001: str) -> F001 | None:
    result = await session.execute(
        select(F001).options(*_f001_load_options()).where(F001.id_f001 == id_f001)
    )
    return result.scalar_one_or_none()


def _f1_response(f1: F001) -> f1Response:
    base = f1Response.model_validate(f1)
    emp = getattr(f1, "employee", None)
    dept = getattr(emp, "department", None) if emp is not None else None
    return base.model_copy(
        update={
            "submitted_by_name": emp.name_emp if emp else f1.id_emp,
            "department_name": dept.name_department if dept else None,
        }
    )


def _mark_submitted(f1: F001) -> None:
    f1.treated = True
    f1.f1_status = F1_STATUS_PENDING_RH


def _resolve_natute(payload: F001Create | F001SubmitUpdate) -> str:
    if getattr(payload, "natute", None):
        return payload.natute  # type: ignore[return-value]
    for sugg in payload.training_suggestions:
        if sugg.nature_ids:
            return sugg.nature_ids[0]
    return DEFAULT_NATUTE


def _objective_with_natures(objective: str | None, nature_ids: list[str]) -> str | None:
    base = objective or ""
    if nature_ids:
        suffix = f"|natures:{','.join(nature_ids)}"
        return base + suffix if base else suffix.lstrip("|")
    return objective


def _require_f001_fill_role(user: CurrentUser) -> None:
    if user.role == "1":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Le formulaire F001 est réservé au directeur",
        )


async def require_f001_owner(
    id_f001: str,
    session: AsyncSession,
    user: CurrentUser,
) -> F001:
    _require_f001_fill_role(user)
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
    if f1.id_emp != user.id_emp:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès non autorisé à ce formulaire",
        )
    return f1


async def _apply_f001_payload(
    f1: F001,
    id_f001: str,
    payload: F001SubmitUpdate,
    session: AsyncSession,
) -> None:
    if payload.director_signature is not None:
        f1.director_signature = payload.director_signature
    if payload.superior_notice is not None:
        f1.superior_notice = payload.superior_notice
    if payload.natute:
        f1.natute = payload.natute
    elif payload.training_suggestions:
        f1.natute = _resolve_natute(payload)

    await session.execute(
        delete(TrainingSuggestion).where(TrainingSuggestion.id_f001 == id_f001)
    )
    for sugg in _build_suggestions(id_f001, payload.training_suggestions):
        session.add(sugg)

    _mark_submitted(f1)


def _build_suggestions(
    id_f001: str, items: list
) -> list[TrainingSuggestion]:
    return [
        TrainingSuggestion(
            id_sugg=str(uuid.uuid4()),
            id_f001=id_f001,
            id_emp=sugg.id_emp,
            theme=sugg.theme,
            objective=_objective_with_natures(sugg.objective, sugg.nature_ids),
            expected_result=sugg.expected_result,
            acceptance=sugg.acceptance,
        )
        for sugg in items
    ]


@router.get("/mine", response_model=List[F001ListItem])
async def list_my_f001(
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    _require_f001_fill_role(user)
    result = await session.execute(
        select(F001)
        .options(selectinload(F001.training_suggestions))
        .where(F001.id_emp == user.id_emp)
        .order_by(F001.year.desc(), F001.id_f001.desc())
    )
    forms = result.scalars().all()
    return [
        F001ListItem(
            id_f001=f.id_f001,
            year=f.year,
            treated=f.treated,
            director_signature=f.director_signature,
            superior_notice=f.superior_notice,
            suggestions_count=len(f.training_suggestions or []),
        )
        for f in forms
    ]


@router.get("/get_f1_reminders", status_code=status.HTTP_200_OK, response_model=List[f1Response])
async def get_f1_R(
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    if user.role not in ("3", "4"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès refusé")
    result = await session.execute(
        select(F001)
        .options(*_f001_load_options())
        .where(F001.treated == True)
        .where(
            or_(
                F001.f1_status.in_([1, 2, 3]),
                F001.f1_status.is_(None),
            )
        )
        .order_by(F001.year.desc(), F001.id_f001.desc())
    )
    forms = result.scalars().all()
    return [_f1_response(f) for f in forms]


@router.get("/{id_f001}", response_model=f1Response)
async def get_f001(
    id_f001: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    return await require_f001_read_access(id_f001, session, user)


@router.patch("/{id_f001}", response_model=f1Response)
async def update_f001(
    id_f001: str,
    payload: F001SubmitUpdate,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    f1 = await require_f001_owner(id_f001, session, user)
    await _apply_f001_payload(f1, id_f001, payload, session)
    await session.commit()
    await session.refresh(f1)
    return f1


@router.delete("/{id_f001}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_f001(
    id_f001: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    f1 = await require_f001_owner(id_f001, session, user)
    await session.delete(f1)
    await session.commit()
    return None


@router.get("/get_TF1/{id_f001}", status_code=status.HTTP_200_OK, response_model=f1Response)
async def get_treated_form(
    id_f001: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    f1 = await require_f001_read_access(id_f001, session, user)
    if not f1.treated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formulaire F001 non soumis",
        )
    return f1


@router.get("/get_NTF1/{id_f001}", status_code=status.HTTP_200_OK, response_model=f1Response)
async def get_Ntreated_form(
    id_f001: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    await require_f001_director_access(id_f001, session, user)
    f1 = (
        await session.execute(
            select(F001).where(F001.id_f001 == id_f001, F001.treated == False)
        )
    ).scalar_one_or_none()
    if not f1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Formulaire F001 non trouvée"
        )
    return f1


@router.post("/", response_model=f1Response, status_code=status.HTTP_201_CREATED)
async def create_f001_with_suggestions(
    payload: F001Create,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    if user.role == "1":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Le formulaire F001 est réservé au directeur",
        )
    if payload.id_emp != user.id_emp and user.role not in ("3", "4"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès non autorisé",
        )

    id_f001 = str(uuid.uuid4())
    submitted = bool(payload.treated)
    f001 = F001(
        id_f001=id_f001,
        id_emp=payload.id_emp,
        director_signature=payload.director_signature,
        superior_notice=payload.superior_notice,
        treated=submitted,
        f1_status=F1_STATUS_PENDING_RH if submitted else 0,
        year=date.today().year,
        natute=_resolve_natute(payload),
        training_suggestions=_build_suggestions(id_f001, payload.training_suggestions),
    )
    session.add(f001)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Violation d'intégrité lors de la création F001",
        )
    await session.refresh(f001)
    return f001


@router.patch("/{id_f001}/submit", response_model=f1Response, status_code=status.HTTP_200_OK)
async def submit_f001(
    id_f001: str,
    payload: F001SubmitUpdate,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    f1 = await require_f001_director_access(id_f001, session, user)
    if f1.treated:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Formulaire F001 déjà soumis",
        )

    await _apply_f001_payload(f1, id_f001, payload, session)
    await session.commit()
    await session.refresh(f1)
    return f1


@router.post("/save_form", response_model=f1Response, status_code=status.HTTP_201_CREATED)
async def create_form(
    payload: f111,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    if user.role == "1":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès refusé")

    f001 = F001(
        id_f001=str(uuid.uuid4()),
        id_emp=payload.id_director,
        treated=False,
        year=date.today().year,
        natute=DEFAULT_NATUTE,
    )
    session.add(f001)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Violation d'intégrité",
        )
    await session.refresh(f001)
    return f1Response.model_validate(f001)


@router.patch("/{id_f001}/treated", response_model=f1Response, status_code=status.HTTP_200_OK)
async def update_f001_treated(
    id_f001: str,
    payload: F001TreatedUpdate,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    if user.role not in ("3", "4"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès refusé")

    f1 = (
        await session.execute(select(F001).where(F001.id_f001 == id_f001))
    ).scalar_one_or_none()
    if not f1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Formulaire F001 non trouvée"
        )

    if payload.f1_status is not None:
        if payload.f1_status not in (F1_STATUS_ACCEPTED_RH, F1_STATUS_REJECTED_RH):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="f1_status invalide pour la revue RH",
            )
        f1.f1_status = payload.f1_status
        f1.treated = True
    elif payload.treated is not None:
        f1.treated = payload.treated
        if payload.treated:
            f1.f1_status = F1_STATUS_PENDING_RH
        else:
            f1.f1_status = 0

    if payload.superior_notice is not None:
        f1.superior_notice = payload.superior_notice

    await session.commit()
    f1 = await _load_f001_full(session, id_f001)
    if not f1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Formulaire F001 non trouvée"
        )
    return _f1_response(f1)


@router.patch("/suggestions/{id_sugg}/acceptance", status_code=status.HTTP_200_OK)
async def update_suggestion_acceptance(
    id_sugg: str,
    payload: SuggestionAcceptanceUpdate,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    if user.role not in ("3", "4"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès refusé")

    sugg = (
        await session.execute(
            select(TrainingSuggestion).where(TrainingSuggestion.id_sugg == id_sugg)
        )
    ).scalar_one_or_none()
    if not sugg:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Suggestion introuvable"
        )

    sugg.acceptance = payload.acceptance
    await session.commit()
    await session.refresh(sugg)
    return {"id_sugg": id_sugg, "acceptance": sugg.acceptance}
