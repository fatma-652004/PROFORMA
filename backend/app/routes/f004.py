import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db_models import F004, ParticipantResponse, SuperiorResponse
from app.dependencies import (
    CurrentUser,
    get_current_user,
    get_db,
    require_f004_participant_access,
    require_f004_read_access,
    require_f004_superior_access,
)
from app.models.forms48Mod import f4PR, f4SR

router = APIRouter(prefix="/formulaires/f004", tags=["formulaires/f004"])


@router.get("/getForm4_PartResp/{id_f004}", status_code=status.HTTP_200_OK, response_model=f4PR)
async def get_f4PR(
    id_f004: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    await require_f004_read_access(id_f004, session, user)
    result = await session.execute(
        select(ParticipantResponse).where(ParticipantResponse.id_f004 == id_f004)
    )
    resp = result.scalar_one_or_none()
    if not resp:
        raise HTTPException(status_code=404, detail="Réponse participant introuvable")
    return resp


@router.get("/getForm4_SupResp/{id_f004}", status_code=status.HTTP_200_OK, response_model=f4SR)
async def get_f4SR(
    id_f004: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    await require_f004_read_access(id_f004, session, user)
    result = await session.execute(
        select(SuperiorResponse).where(SuperiorResponse.id_f004 == id_f004)
    )
    resp = result.scalar_one_or_none()
    if not resp:
        raise HTTPException(status_code=404, detail="Réponse supérieur introuvable")
    return resp


@router.patch("/save_PartResp/{id_f004}", status_code=status.HTTP_200_OK)
async def save_f4PR(
    id_f004: str,
    payload: dict,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    await require_f004_participant_access(id_f004, session, user)

    try:
        existing = (
            await session.execute(
                select(ParticipantResponse).where(ParticipantResponse.id_f004 == id_f004)
            )
        ).scalar_one_or_none()

        if existing:
            existing.content_eval = payload.get("content_eval")
            existing.animator_eval = payload.get("animator_eval")
            existing.support_eval = payload.get("support_eval")
            existing.atmosphere_eval = payload.get("atmosphere_eval")
            existing.documentation_eval = payload.get("documentation_eval")
            existing.satisfaction_degree = payload.get("satisfaction_degree")
            existing.suggestion = payload.get("suggestion")
            existing.signature = payload.get("signature")
            rr = existing
        else:
            rr = ParticipantResponse(
                id=str(uuid.uuid4()),
                id_f004=id_f004,
                content_eval=payload.get("content_eval"),
                animator_eval=payload.get("animator_eval"),
                support_eval=payload.get("support_eval"),
                atmosphere_eval=payload.get("atmosphere_eval"),
                documentation_eval=payload.get("documentation_eval"),
                satisfaction_degree=payload.get("satisfaction_degree"),
                suggestion=payload.get("suggestion"),
                signature=payload.get("signature"),
            )
            session.add(rr)

        await session.execute(
            update(F004).where(F004.id_f004 == id_f004).values(status1=1)
        )
        await session.commit()
        await session.refresh(rr)
    except SQLAlchemyError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erreur lors de l'enregistrement de la réponse participant",
        )

    return rr


@router.patch("/save_SupResp/{id_f004}", status_code=status.HTTP_200_OK)
async def save_f4SR(
    id_f004: str,
    payload: f4SR,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    await require_f004_superior_access(id_f004, session, user)

    try:
        existing = (
            await session.execute(
                select(SuperiorResponse).where(SuperiorResponse.id_f004 == id_f004)
            )
        ).scalar_one_or_none()

        if existing:
            existing.sup_feedback = payload.sup_feedback
            existing.signature_sup = payload.signature_sup
            rr = existing
        else:
            rr = SuperiorResponse(
                id=str(uuid.uuid4()),
                id_f004=payload.id_f004,
                sup_feedback=payload.sup_feedback,
                signature_sup=payload.signature_sup,
            )
            session.add(rr)

        await session.execute(
            update(F004).where(F004.id_f004 == payload.id_f004).values(status2=1)
        )
        await session.commit()
        await session.refresh(rr)
    except SQLAlchemyError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erreur lors de l'enregistrement de la réponse supérieur",
        )

    return rr
