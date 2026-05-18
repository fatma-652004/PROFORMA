from pydantic import BaseModel, EmailStr, Field
 
class orgBase(BaseModel):
    id_organism : str= Field(...,length=9)
    name_organism: str = Field(..., min_length=2, max_length=50)

class orgAdd(orgBase):
    email_organism : EmailStr= Field(..., min_length=10, max_length=50)
    organism_location: str = Field(..., min_length=10, max_length=300)

class orgResponse(orgBase):
    class Config:
        from_attributes = True

class NatureSchema(BaseModel):
    id_nature: int
    name_nature: str

    class Config:
        from_attributes = True # Allows Pydantic to read SQLAlchemy objects