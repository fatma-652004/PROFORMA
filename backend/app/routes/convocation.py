from typing import List
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db_models import Action, Employee, Organism, Participate, TrainingInvitation
from app.dependencies import (
    CurrentUser,
    get_current_user,
    get_db,
    require_management_role,
    require_self_or_management,
)
from app.models.convv import (
    InvitationStatusUpdate,
    TrainingInvitationCreate,
    TrainingInvitationOut,
    decisionMM,
)
from app.models.participationMod import participBase, training_invitation
from app.routes.participation import create_participation_record

router = APIRouter(prefix="/training-invitations", tags=["training-invitations"])

_ALLOWED_STATUSES = frozenset({"pending", "sent", "accepted", "declined"})


def _invitation_select():
    return select(
        TrainingInvitation.id_training_invitation,
        TrainingInvitation.id_emp,
        TrainingInvitation.invitation_status,
        Action.id_action,
        Action.action_theme,
        Action.action_desc,
        Action.start_date,
        Action.end_date,
        Organism.name_organism,
    ).select_from(TrainingInvitation).join(
        Action, Action.id_action == TrainingInvitation.id_action
    ).join(Organism, Organism.id_organism == Action.id_organism)


def _row_to_invitation_dict(row) -> dict:
    return {
        "id_action": row.id_action,
        "title": row.action_theme,
        "desc_formation": row.action_desc,
        "dateDeb": str(row.start_date),
        "dateFin": str(row.end_date),
        "organisme": row.name_organism,
        "id_training_invitation": row.id_training_invitation,
        "id_emp": row.id_emp,
        "invitation_status": row.invitation_status,
    }


async def _list_invitations_for_emp(session: AsyncSession, id_emp: str) -> list[dict]:
    stmt = _invitation_select().where(TrainingInvitation.id_emp == id_emp)
    rows = (await session.execute(stmt)).all()
    return [_row_to_invitation_dict(row) for row in rows]


async def _list_all_invitations(session: AsyncSession) -> list[dict]:
    rows = (await session.execute(_invitation_select())).all()
    return [_row_to_invitation_dict(row) for row in rows]


async def _create_invitations(
    payload: List[TrainingInvitationCreate],
    session: AsyncSession,
) -> list[TrainingInvitation]:
    created = []
    for item in payload:
        invitation = TrainingInvitation(
            id_training_invitation=str(uuid4()),
            id_emp=item.id_emp,
            id_action=item.id_action,
            id_participation=None,
            invitation_status="pending",
        )
        session.add(invitation)
        created.append(invitation)

    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Une ou plusieurs invitations existent déjà.",
        )

    for inv in created:
        await session.refresh(inv)
    return created


@router.patch("/decision/{id_p}", status_code=status.HTTP_200_OK, response_model=training_invitation)
async def decision_training_invitation(
    id_p: str,
    payload: decisionMM,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    invitation = (
        await session.execute(
            select(TrainingInvitation).where(
                TrainingInvitation.id_training_invitation == id_p
            )
        )
    ).scalar_one_or_none()
    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Invitation introuvable"
        )

    if invitation.id_emp != user.id_emp:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seul le participant invité peut répondre",
        )

    if payload.decision not in ("accepted", "declined"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Décision invalide (accepted ou declined)",
        )

    if payload.decision == "accepted":
        x = participBase(
            id_participation=id_p,
            id_emp=invitation.id_emp,
            id_action=invitation.id_action,
        )
        await create_participation_record(x, session)
        invitation.id_participation = id_p

    invitation.invitation_status = payload.decision
    session.add(invitation)
    await session.commit()
    await session.refresh(invitation)
    return invitation


@router.patch("/{id_training_invitation}/status", status_code=status.HTTP_200_OK)
async def update_invitation_status(
    id_training_invitation: str,
    payload: InvitationStatusUpdate,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    if payload.invitation_status not in _ALLOWED_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Statut d'invitation invalide",
        )

    invitation = (
        await session.execute(
            select(TrainingInvitation).where(
                TrainingInvitation.id_training_invitation == id_training_invitation
            )
        )
    ).scalar_one_or_none()
    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Invitation introuvable"
        )

    invitation.invitation_status = payload.invitation_status
    session.add(invitation)
    await session.commit()
    await session.refresh(invitation)
    return {"id_training_invitation": invitation.id_training_invitation, "invitation_status": invitation.invitation_status}


@router.post(
    "/ajouter_invitation",
    response_model=List[TrainingInvitationOut],
    status_code=status.HTTP_201_CREATED,
)
async def add_training_invitations(
    payload: List[TrainingInvitationCreate],
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    return await _create_invitations(payload, session)


@router.get("/get_training_invitations/{id_emp}", response_model=List[dict])
async def get_training_invitations(
    id_emp: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_self_or_management(id_emp, user)
    return await _list_invitations_for_emp(session, id_emp)


@router.get("/get_all_tr", response_model=List[dict])
async def get_allTR(
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    return await _list_all_invitations(session)


@router.get("/get_all", response_model=List[dict])
async def get_all_alias(
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    return await _list_all_invitations(session)


@router.post("/add", response_model=List[TrainingInvitationOut], status_code=status.HTTP_201_CREATED)
async def add_training_invitations_alias(
    payload: List[TrainingInvitationCreate],
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    return await _create_invitations(payload, session)


@router.delete("/delete/{id}", status_code=status.HTTP_200_OK)
async def delete_training_invitation(
    id: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    invitation = (
        await session.execute(
            select(TrainingInvitation).where(
                TrainingInvitation.id_training_invitation == id
            )
        )
    ).scalar_one_or_none()
    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Invitation introuvable"
        )
    await session.delete(invitation)
    await session.commit()
    return {"detail": "Invitation supprimée"}


@router.post("/send/{id}", status_code=status.HTTP_200_OK)
async def send_training_invitation(
    id: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    invitation = (
        await session.execute(
            select(TrainingInvitation).where(
                TrainingInvitation.id_training_invitation == id
            )
        )
    ).scalar_one_or_none()
    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Invitation introuvable"
        )
    invitation.invitation_status = "sent"
    session.add(invitation)
    await session.commit()
    await session.refresh(invitation)
    return {"detail": "Convocation envoyée"}
