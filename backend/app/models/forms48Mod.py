from pydantic import BaseModel, ConfigDict, Field
 
class f8Base(BaseModel):
    id_f008 : str= Field(...,length=9)
    id_participation : str= Field(...,length=9)
    status: bool 

class f8Resp(BaseModel):
    id_f008 : str= Field(...,length=9)

    mastering_tasks : int
    skill_acquirement : int
    acquired_old_skills_reinforcement: int

    training_transfer : int
    impact_tasks : int
    impact_spirit: int

    improvement_operational_skills : int
    improvement_motivation : int
    relevance_old_skills_reinforcement: int

    class Config:
        from_attributes = True

class f4PR(BaseModel):
    id_f004            :str= Field(...,length=9)
    content_eval       : int
    animator_eval     : int
    support_eval      : int
    atmosphere_eval    : int
    documentation_eval : int
    satisfaction_degree : int
    suggestion         :str
    signature          :str= Field(...,length=225)
        
    model_config = ConfigDict(from_attributes=True)

    

class f4SR(BaseModel):
    id_f004            :str= Field(...,length=9)
    sup_feedback       : str
    signature_sup     : str = Field(..., max_length=255)

