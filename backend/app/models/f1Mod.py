from pydantic import BaseModel
from typing import List, Optional


# ─── Nature ───────────────────────────────────────────────────────────────────

class NatureSchema(BaseModel):
    id_nature: str
    name_nature: str

    class Config:
        from_attributes = True


# ─── TrainingSuggestion ───────────────────────────────────────────────────────

class TrainingSuggestionCreate(BaseModel):
    id_emp: str
    theme: Optional[str] = None
    objective: Optional[str] = None        # CSV des objectifs cochés ex: "sensibilisation,formationInterne"
    expected_result: Optional[str] = None
    acceptance: Optional[bool] = None
    nature_ids: List[str] = []             # ids des natures sélectionnées


class TrainingSuggestionResponse(BaseModel):
    id_sugg: str
    id_emp: str
    theme: Optional[str] = None
    objective: Optional[str] = None
    expected_result: Optional[str] = None
    acceptance: Optional[bool] = None
    natures: List[NatureSchema] = []       # natures résolues en réponse

    class Config:
        from_attributes = True


# ─── F001 ─────────────────────────────────────────────────────────────────────

class f1Base(BaseModel):
    id_director: str
    id_f001: str

# f1_status: 0=draft, 1=pending RH, 2=accepted RH, 3=rejected RH
F1_STATUS_DRAFT = 0
F1_STATUS_PENDING_RH = 1
F1_STATUS_ACCEPTED_RH = 2
F1_STATUS_REJECTED_RH = 3


class F001TreatedUpdate(BaseModel):
    treated: Optional[bool] = None
    f1_status: Optional[int] = None
    superior_notice: Optional[str] = None


class SuggestionAcceptanceUpdate(BaseModel):
    acceptance: bool


class f111(BaseModel):
    id_director:str

class F001Create(BaseModel):
    id_emp: str
    director_signature: Optional[str] = None
    superior_notice: Optional[str] = None
    treated: Optional[bool] = False
    natute: Optional[str] = "NAT01"
    training_suggestions: List[TrainingSuggestionCreate] = []


class F001SubmitUpdate(BaseModel):
    director_signature: Optional[str] = None
    superior_notice: Optional[str] = None
    natute: Optional[str] = None
    training_suggestions: List[TrainingSuggestionCreate] = []


class f1Response(BaseModel):
    id_f001: str
    id_emp: str
    director_signature: Optional[str] = None
    superior_notice: Optional[str] = None
    treated: Optional[bool] = None
    f1_status: Optional[int] = None
    year: Optional[int] = None
    training_suggestions: List[TrainingSuggestionResponse] = []
    submitted_by_name: Optional[str] = None
    department_name: Optional[str] = None

    class Config:
        from_attributes = True


class F001ListItem(BaseModel):
    id_f001: str
    year: Optional[int] = None
    treated: Optional[bool] = None
    director_signature: Optional[str] = None
    superior_notice: Optional[str] = None
    suggestions_count: int = 0

    class Config:
        from_attributes = True