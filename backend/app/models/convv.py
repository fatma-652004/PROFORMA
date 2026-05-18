from typing import Literal

from pydantic import BaseModel

from app.db_models import TrainingInvitation


class TrainingInvitationCreate(BaseModel):
    id_action: str
    id_emp: str


class decisionMM(BaseModel):
    decision: str


InvitationStatusValue = Literal["pending", "sent", "accepted", "declined"]


class InvitationStatusUpdate(BaseModel):
    invitation_status: InvitationStatusValue


class TrainingInvitationOut(TrainingInvitationCreate):
    id_training_invitation: str
    invitation_status: str

    class Config:
        from_attributes = True
