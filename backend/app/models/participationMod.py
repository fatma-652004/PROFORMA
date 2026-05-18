from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime, date
 
class participBase(BaseModel):
    id_participation : str= Field(...,length=9)
    id_emp: str = Field(...,length=9)
    id_action: str = Field(..., length=9)

    class Config:
        from_attributes = True

class participF4(participBase):
    id_f004:str=Field(...,length=9)

class participF8(participBase):
    id_f008:str=Field(...,length=9)

class training_invitation(participBase):
    invitation_status:str


class participationResponse(participBase):
    class Config:
        from_attributes = True


class participationHeaderResponse(BaseModel):
    id_participation: str
    id_action: str
    nature: Optional[str] = None
    action_theme: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    matricule: Optional[str] = None
    nom_participant: Optional[str] = None
    organisme: Optional[str] = None
    id_superior: Optional[str] = None
    status1: Optional[int] = None
    status2: Optional[int] = None
    f008_status: Optional[int] = None

    class Config:
        from_attributes = True