import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db_models import AcquiredSkillsEvaluation, F008, RelevanceEvaluation, TransferEvaluation
from app.dependencies import CurrentUser, get_current_user, get_db, require_f008_access
from app.models.forms48Mod import f8Resp

router = APIRouter(prefix="/formulaires/f008", tags=["formulaires/f008"])


@router.get("/get_dataF008/{id_f008}", status_code=status.HTTP_200_OK, response_model=f8Resp)
async def get_F008(
    id_f008: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    await require_f008_access(id_f008, session, user)

    result = await session.execute(select(F008).where(F008.id_f008 == id_f008))
    f8 = result.scalar_one_or_none()

    if not f8:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formulaire F008 non trouvée",
        )

    p1 = (
        await session.execute(
            select(AcquiredSkillsEvaluation).where(
                AcquiredSkillsEvaluation.id_f008 == id_f008
            )
        )
    ).scalar_one_or_none()
    p2 = (
        await session.execute(
            select(TransferEvaluation).where(TransferEvaluation.id_f008 == id_f008)
        )
    ).scalar_one_or_none()
    p3 = (
        await session.execute(
            select(RelevanceEvaluation).where(RelevanceEvaluation.id_f008 == id_f008)
        )
    ).scalar_one_or_none()

    if not p1 or not p2 or not p3:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Données d'évaluation F008 incomplètes",
        )

    return {
        "id_f008": id_f008,
        "mastering_tasks": p1.mastering_tasks,
        "skill_acquirement": p1.skill_acquirement,
        "acquired_old_skills_reinforcement": p1.old_skills_reinforcement,
        "training_transfer": p2.training_transfer,
        "impact_tasks": p2.impact_tasks,
        "impact_spirit": p2.impact_spirit,
        "improvement_operational_skills": p3.improvement_operational_skills,
        "improvement_motivation": p3.improvement_motivation,
        "relevance_old_skills_reinforcement": p3.old_skills_reinforcement,
    }


@router.patch("/", status_code=status.HTTP_200_OK)
async def save_F008(
    payload: f8Resp,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    await require_f008_access(payload.id_f008, session, user)

    f8 = (
        await session.execute(select(F008).where(F008.id_f008 == payload.id_f008))
    ).scalar_one_or_none()

    if not f8:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Formulaire F008 introuvable",
        )

    if f8.status == 1:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Formulaire déjà soumis",
        )

    try:
        p1 = (
            await session.execute(
                select(AcquiredSkillsEvaluation).where(
                    AcquiredSkillsEvaluation.id_f008 == payload.id_f008
                )
            )
        ).scalar_one_or_none()
        if p1:
            p1.mastering_tasks = payload.mastering_tasks
            p1.skill_acquirement = payload.skill_acquirement
            p1.old_skills_reinforcement = payload.acquired_old_skills_reinforcement
        else:
            session.add(
                AcquiredSkillsEvaluation(
                    id=str(uuid.uuid4()),
                    id_f008=payload.id_f008,
                    mastering_tasks=payload.mastering_tasks,
                    skill_acquirement=payload.skill_acquirement,
                    old_skills_reinforcement=payload.acquired_old_skills_reinforcement,
                )
            )

        p2 = (
            await session.execute(
                select(TransferEvaluation).where(
                    TransferEvaluation.id_f008 == payload.id_f008
                )
            )
        ).scalar_one_or_none()
        if p2:
            p2.training_transfer = payload.training_transfer
            p2.impact_tasks = payload.impact_tasks
            p2.impact_spirit = payload.impact_spirit
        else:
            session.add(
                TransferEvaluation(
                    id=str(uuid.uuid4()),
                    id_f008=payload.id_f008,
                    training_transfer=payload.training_transfer,
                    impact_tasks=payload.impact_tasks,
                    impact_spirit=payload.impact_spirit,
                )
            )

        p3 = (
            await session.execute(
                select(RelevanceEvaluation).where(
                    RelevanceEvaluation.id_f008 == payload.id_f008
                )
            )
        ).scalar_one_or_none()
        if p3:
            p3.improvement_operational_skills = payload.improvement_operational_skills
            p3.improvement_motivation = payload.improvement_motivation
            p3.old_skills_reinforcement = payload.relevance_old_skills_reinforcement
        else:
            session.add(
                RelevanceEvaluation(
                    id=str(uuid.uuid4()),
                    id_f008=payload.id_f008,
                    improvement_operational_skills=payload.improvement_operational_skills,
                    improvement_motivation=payload.improvement_motivation,
                    old_skills_reinforcement=payload.relevance_old_skills_reinforcement,
                )
            )

        await session.execute(
            update(F008).where(F008.id_f008 == payload.id_f008).values(status=1)
        )
        await session.commit()
    except SQLAlchemyError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Erreur lors de l'enregistrement du formulaire F008",
        )

    return payload
