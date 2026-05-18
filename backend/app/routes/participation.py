from collections import defaultdict
from datetime import date, datetime
from typing import List
from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
import uuid

from app.routes.mail import (
    build_mail_list,
    fetch_f001_for_employees,
    fetch_forms_for_employees,
    is_f001_reminders_enabled,
)
from app.db_models import Participate, Employee, Action, F004, F008, Nature, Organism, Profile, TrainingInvitation
from app.models.participationMod import participBase, participationHeaderResponse
from app.dependencies import (
    CurrentUser,
    F008_ALLOWED_ROLES,
    MANAGEMENT_ROLES,
    get_current_user,
    get_db,
    require_management_role,
    require_self_or_management,
)
router = APIRouter(prefix="/participation", tags=["Participation"])


def _as_date(value: date | datetime | None) -> date | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    return value
 

#ok
@router.get("/rappels/{id_emp}", status_code=status.HTTP_200_OK)
async def get_rappels(
    id_emp: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    profile = (
        await session.execute(
            select(Profile.id_emp, Profile.role_emp, Profile.email_emp).where(
                Profile.id_emp == id_emp
            )
        )
    ).mappings().first()

    if not profile:
        raise HTTPException(status_code=404, detail="Employee not found")

    require_self_or_management(id_emp, user)

    _, f004_s0, f004_s1s2, f008_sup = await fetch_forms_for_employees(session, [id_emp])
    f001 = (
        await fetch_f001_for_employees(session, [id_emp])
        if is_f001_reminders_enabled()
        else defaultdict(list)
    )

    return build_mail_list([profile], f004_s0, f004_s1s2, f008_sup, f001)
    
            
#ok
@router.get("/getParticip/{id_particip}", response_model=participBase, status_code=status.HTTP_200_OK)
async def get_participation(
    id_particip: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    part = (
        await session.execute(
            select(Participate).where(Participate.id_participation == id_particip)
        )
    ).scalar_one_or_none()
    if not part:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Participation non trouvée")
    if (
        user.role not in MANAGEMENT_ROLES
        and part.id_emp != user.id_emp
        and part.id_superior != user.id_emp
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès non autorisé")
    return participBase.from_orm(part)


#?
@router.get("/getHeader/{type}/{id_form}", status_code=status.HTTP_200_OK, response_model=participationHeaderResponse)
async def getHeader(
    type: int,
    id_form: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    f004_row = None
    f008_row = None
    if type == 8:
        f008_row = (
            await session.execute(select(F008).where(F008.id_f008 == id_form))
        ).scalar_one_or_none()
        id_particip = f008_row.id_participation if f008_row else None
    elif type == 4:
        f004_row = (
            await session.execute(select(F004).where(F004.id_f004 == id_form))
        ).scalar_one_or_none()
        id_particip = f004_row.id_participation if f004_row else None
    else:
        raise HTTPException(status_code=404, detail="Type invalide")

    if not id_particip:
        raise HTTPException(status_code=404, detail="Formulaire non trouvé")

    part = (
        await session.execute(
            select(Participate).where(Participate.id_participation == id_particip)
        )
    ).scalar_one_or_none()
    if not part:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Participation non trouvée")

    if not (
        user.role in MANAGEMENT_ROLES
        or user.role in F008_ALLOWED_ROLES
        or part.id_emp == user.id_emp
        or part.id_superior == user.id_emp
    ):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Accès non autorisé")

    action = (
        await session.execute(select(Action).where(Action.id_action == part.id_action))
    ).scalar_one_or_none()
    if not action:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Action non trouvée")

    nom = (
        await session.execute(select(Employee.name_emp).where(Employee.id_emp == part.id_emp))
    ).scalar_one_or_none()
    nature = (
        await session.execute(
            select(Nature.name_nature).where(Nature.id_nature == action.id_nature)
        )
    ).scalar_one_or_none()
    org = (
        await session.execute(
            select(Organism.name_organism).where(Organism.id_organism == action.id_organism)
        )
    ).scalar_one_or_none()

    header = {
        "id_participation": part.id_participation,
        "id_action": part.id_action,
        "nature": nature,
        "action_theme": action.action_theme,
        "start_date": _as_date(action.start_date),
        "end_date": _as_date(action.end_date),
        "matricule": part.id_emp,
        "nom_participant": nom,
        "organisme": org,
        "id_superior": part.id_superior,
        "status1": f004_row.status1 if f004_row else None,
        "status2": f004_row.status2 if f004_row else None,
        "f008_status": f008_row.status if f008_row else None,
    }

    return header

    

async def create_participation_record(
    payload: participBase, session: AsyncSession
) -> Participate:
    """Create participation + F004 + F008 (callable from routes with an active session)."""
    existing = (
        await session.execute(
            select(Participate).where(
                Participate.id_participation == payload.id_participation
            )
        )
    ).scalar_one_or_none()
    if existing:
        return existing

    result_emp = (
        await session.execute(select(Employee).where(Employee.id_emp == payload.id_emp))
    ).scalar_one_or_none()
    if not result_emp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employé introuvable")

    result_form = (
        await session.execute(select(Action).where(Action.id_action == payload.id_action))
    ).scalar_one_or_none()
    if not result_form:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Formation introuvable")

    partt = Participate(
        id_participation=payload.id_participation,
        id_emp=payload.id_emp,
        id_superior=result_emp.id_superior,
        id_action=payload.id_action,
    )
    f004 = F004(
        id_f004=str(uuid.uuid4()),
        id_participation=payload.id_participation,
        status1=0,
        status2=0,
    )
    f008 = F008(
        id_f008=str(uuid.uuid4()),
        id_participation=payload.id_participation,
        status=0,
    )

    session.add_all([partt, f004, f008])
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Participation déjà existante ou violation d'intégrité",
        )
    await session.refresh(partt)
    return partt


@router.post("/ajouterPart/", response_model=participBase, status_code=status.HTTP_201_CREATED)
async def create_participation(
    payload: participBase,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    return await create_participation_record(payload, session)


@router.get("/plan_formation/{id_emp}", response_model=List[dict])
async def get_plan_formation(
    id_emp: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_self_or_management(id_emp, user)
    today = date.today()

    stmt = (
        select(
            Action.id_action,
            Action.action_theme,
            Action.action_desc,
            Action.id_class,
            Action.start_date,
            Action.end_date,
            Action.action_location,
            Action.id_organism,
        )
        .select_from(Participate)
        .join(Action, Action.id_action == Participate.id_action)
        .where(Participate.id_emp == id_emp)
    )

    rows = (await session.execute(stmt)).mappings().all()

    result = []
    for row in rows:
        start = _as_date(row["start_date"])
        end = _as_date(row["end_date"])

        if end and end < today:
            status = "completed"
        elif start and start <= today and (not end or end >= today):
            status = "ongoing"
        else:
            status = "upcoming"

        org_name = None
        if row["id_organism"]:
            org_name = (
                await session.execute(
                    select(Organism.name_organism).where(
                        Organism.id_organism == row["id_organism"]
                    )
                )
            ).scalar_one_or_none()

        result.append({
            "id_action": row["id_action"],
            "action_theme": row["action_theme"] or "",
            "action_desc": row["action_desc"] or "",
            "action_location": row["action_location"] or "",
            "id_class": row["id_class"] or "",
            "start_date": start.isoformat() if start else None,
            "end_date": end.isoformat() if end else None,
            "status": status,
            "organisme": org_name or "",
        })

    return result
 




