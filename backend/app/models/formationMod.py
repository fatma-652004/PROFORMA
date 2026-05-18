from pydantic import BaseModel

class trainBase(BaseModel):
    id_action: str
    type: str
    nature: str
    classe: str
    organisme: str
    local: str
    theme: str
    description: str
    start_date: str
    end_date: str

    class Config:
        from_attributes = True

class trainAdd(trainBase):
    pass

    
class trainUpd(BaseModel):
    local: str | None = None
    description: str | None = None
    theme: str | None = None
    start_date: str | None = None
    end_date: str | None = None

class trainResponse(BaseModel):
    class Config:
        from_attributes = True


class DeleteResponse(BaseModel):
    detail: str