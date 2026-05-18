from pydantic import BaseModel, Field


class RecommendRequest(BaseModel):
    name_emp: str = Field(..., min_length=1)
    id_department: str = Field(..., min_length=1)
    occupation: str | None = None


class RecommendationItem(BaseModel):
    theme: str
    classe: str | None = None
    score_final: float
    score_demo: float
    nb_ratings: int


class RecommendResponse(BaseModel):
    id_emp: str
    name_emp: str
    name_department: str
    recommendations: list[RecommendationItem]
