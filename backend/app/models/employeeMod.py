from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime
 
class empBase(BaseModel):
    id_emp : str
    name_emp:  Optional[str]  = None
    role_emp: str = "1"

class empGet(empBase):
    id_direction: Optional[str] 
    id_department: Optional[str] 
    email_emp: Optional[EmailStr] = None
 
class veri_mat(BaseModel):
    id_emp: str

class veri_em(BaseModel):
    email_emp: EmailStr

class empCreate(empBase):
    email_emp: EmailStr = Field(..., example="alice@example.com")
    password: str = Field(..., min_length=8)
 
class profile(BaseModel):
    email_emp: EmailStr = Field(..., example="alice@example.com")
    password: str = Field(..., min_length=8)

 
class empUpdate(BaseModel):
    id_direction: Optional[str]
    id_department: Optional[str] 
    email_emp: Optional[EmailStr] = None
    password: Optional[str] = Field(..., min_length=8)
 
 
class empResponse(empBase):
    email_emp: EmailStr
    role_emp: str
    access_token: str                     # JWT sent back on registration
    token_type:   str = "bearer"

    class Config:
        from_attributes = True  # enables ORM mode


class DepartmentOut(BaseModel):
    id_department: str
    name_department: str

    class Config:
        from_attributes = True


class EmployeeOut(BaseModel):
    id_emp: str
    name_emp: str

    class Config:
        from_attributes = True


class DirectionOut(BaseModel):
    id_direction: str
    name_direction: str

    class Config:
        from_attributes = True


class EmployeeAdminOut(BaseModel):
    id_emp: str
    name_emp: str
    occupation: Optional[str] = None
    id_superior: Optional[str] = None
    superior_name: Optional[str] = None
    id_department: Optional[str] = None
    name_department: Optional[str] = None
    id_direction: Optional[str] = None
    name_direction: Optional[str] = None
    role_emp: str = "1"
    has_profile: bool = False
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class EmployeeAdminCreate(BaseModel):
    id_emp: str = Field(..., min_length=1)
    name_emp: str = Field(..., min_length=1)
    occupation: Optional[str] = None
    id_department: Optional[str] = None
    id_direction: Optional[str] = None
    id_superior: Optional[str] = None


class EmployeeAdminUpdate(BaseModel):
    name_emp: Optional[str] = None
    occupation: Optional[str] = None
    id_department: Optional[str] = None
    id_direction: Optional[str] = None
    id_superior: Optional[str] = None


class prrr(BaseModel):
    id_emp:str
    email_emp:str
 