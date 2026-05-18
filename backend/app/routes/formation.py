from datetime import date
from typing import List

from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from app.db_models import (
    AcquiredSkillsEvaluation,
    Action,
    Class,
    F004,
    F008,
    Nature,
    Organism,
    ParticipantResponse,
    Participate,
    RelevanceEvaluation,
    SuperiorResponse,
    TrainingInvitation,
    TransferEvaluation,
    Type,
)
from app.dependencies import CurrentUser, get_current_user, get_db, require_management_role

from app.models.formationMod import trainAdd, trainUpd, DeleteResponse

router = APIRouter(prefix="/formation", tags=["Formation"])


async def _delete_participation_forms(session: AsyncSession, id_participation: str) -> None:
    f004_ids = (
        await session.execute(
            select(F004.id_f004).where(F004.id_participation == id_participation)
        )
    ).scalars().all()
    for id_f004 in f004_ids:
        await session.execute(
            delete(ParticipantResponse).where(ParticipantResponse.id_f004 == id_f004)
        )
        await session.execute(
            delete(SuperiorResponse).where(SuperiorResponse.id_f004 == id_f004)
        )
        await session.execute(delete(F004).where(F004.id_f004 == id_f004))

    f008_ids = (
        await session.execute(
            select(F008.id_f008).where(F008.id_participation == id_participation)
        )
    ).scalars().all()
    for id_f008 in f008_ids:
        await session.execute(
            delete(AcquiredSkillsEvaluation).where(
                AcquiredSkillsEvaluation.id_f008 == id_f008
            )
        )
        await session.execute(
            delete(TransferEvaluation).where(TransferEvaluation.id_f008 == id_f008)
        )
        await session.execute(
            delete(RelevanceEvaluation).where(RelevanceEvaluation.id_f008 == id_f008)
        )
        await session.execute(delete(F008).where(F008.id_f008 == id_f008))


def _parse_date(value: str, field_name: str) -> date:
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Date invalide pour {field_name} (format attendu : AAAA-MM-JJ)",
        ) from exc


def _date_str(value: date | None) -> str:
    if value is None:
        return ""
    return value.isoformat()


async def _lookup_label(
    session: AsyncSession,
    model,
    id_column,
    name_column,
    id_value: str,
) -> str:
    if not id_value:
        return ""
    result = (
        await session.execute(select(name_column).where(id_column == id_value))
    ).scalar_one_or_none()
    return result if result else id_value


async def _action_to_train_add(action: Action, session: AsyncSession) -> trainAdd:
    return trainAdd(
        id_action=action.id_action,
        type=await _lookup_label(session, Type, Type.id_type, Type.name_type, action.id_type),
        nature=await _lookup_label(
            session, Nature, Nature.id_nature, Nature.name_nature, action.id_nature
        ),
        classe=await _lookup_label(
            session, Class, Class.id_class, Class.name_class, action.id_class
        ),
        organisme=await _lookup_label(
            session, Organism, Organism.id_organism, Organism.name_organism, action.id_organism
        ),
        local=action.action_location or "",
        theme=action.action_theme or "",
        description=action.action_desc or "",
        start_date=_date_str(action.start_date),
        end_date=_date_str(action.end_date),
    )


@router.post("/ajouter_formation/", response_model=trainAdd, status_code=status.HTTP_201_CREATED)
async def add_action(
    payload: trainAdd,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    try:
        existing = (
            await session.execute(select(Action).where(Action.id_action == payload.id_action))
        ).scalar_one_or_none()
        if existing:
            raise HTTPException(status_code=409, detail="Cette Action existe déjà !")

        start = _parse_date(payload.start_date, "start_date")
        end = _parse_date(payload.end_date, "end_date")

        new_formation = Action(
            id_action=payload.id_action,
            id_type=payload.type,
            id_nature=payload.nature,
            id_class=payload.classe,
            id_organism=payload.organisme,
            start_date=start,
            end_date=end,
            action_location=payload.local,
            action_theme=payload.theme,
            action_desc=payload.description,
        )

        session.add(new_formation)
        await session.commit()
        await session.refresh(new_formation)

        return await _action_to_train_add(new_formation, session)
    except HTTPException:
        await session.rollback()
        raise
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Référence invalide (type, nature, classe ou organisme introuvable). "
                "Vérifiez les données de référence (type, nature, classe, organisme)."
            ),
        ) from exc
    except Exception as e:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erreur interne: {str(e)}",
        ) from e


@router.get("/consulter_action/{id_action}/", response_model=trainAdd)
async def consulter_action(
    id_action: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    action = (
        await session.execute(select(Action).where(Action.id_action == id_action))
    ).scalar_one_or_none()
    if not action:
        raise HTTPException(status_code=404, detail="Action non trouvé !")

    return await _action_to_train_add(action, session)


@router.get("/", response_model=List[trainAdd])
async def getAll(
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    result = await session.execute(select(Action))
    actions = result.scalars().all()

    if not actions:
        return []

    return [await _action_to_train_add(i, session) for i in actions]


@router.patch("/modifier_action/{id_action}", response_model=trainAdd, status_code=status.HTTP_200_OK)
async def upd_action(
    id_action: str,
    payload: trainUpd,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    action = (
        await session.execute(select(Action).where(Action.id_action == id_action))
    ).scalar_one_or_none()
    if not action:
        raise HTTPException(status_code=404, detail="Action non trouvé !")

    updates = payload.model_dump(exclude_unset=True)
    field_mapping = {
        "local": "action_location",
        "description": "action_desc",
        "theme": "action_theme",
    }
    for field, value in updates.items():
        if field in ("start_date", "end_date") and value is not None:
            value = _parse_date(value, field)
        db_field = field_mapping.get(field, field)
        setattr(action, db_field, value)

    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Erreur dans la modification d'une donnée",
        )

    await session.refresh(action)
    return await _action_to_train_add(action, session)


@router.delete("/supprimer_action/{id_action}", status_code=status.HTTP_200_OK, response_model=DeleteResponse)
async def supp_action(
    id_action: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    action = (
        await session.execute(select(Action).where(Action.id_action == id_action))
    ).scalar_one_or_none()
    if not action:
        raise HTTPException(status_code=404, detail="Action non trouvée")

    try:
        await session.execute(
            delete(TrainingInvitation).where(TrainingInvitation.id_action == id_action)
        )

        participation_ids = (
            await session.execute(
                select(Participate.id_participation).where(
                    Participate.id_action == id_action
                )
            )
        ).scalars().all()
        for id_participation in participation_ids:
            await _delete_participation_forms(session, id_participation)

        await session.execute(
            delete(Participate).where(Participate.id_action == id_action)
        )
        await session.execute(delete(Action).where(Action.id_action == id_action))
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_406_NOT_ACCEPTABLE,
            detail="Erreur dans la suppression de la formation",
        )

    return {"detail": "Action supprimée"}
