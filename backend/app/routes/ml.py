import unicodedata

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.ml_access import require_ml_access
from app.dependencies import CurrentUser, get_db
from app.ml.employee_resolve import resolve_employee_by_identity
from app.ml.schemas import RecommendRequest, RecommendResponse, RecommendationItem
from app.ml.service import get_recommender

router = APIRouter(prefix="/ml", tags=["ML"])


def _normalize_ml_text(value: str) -> str:
    """Uppercase ASCII-friendly label for ML CSV matching (e.g. Employé → EMPLOYE)."""
    folded = (
        unicodedata.normalize("NFKD", value)
        .encode("ascii", "ignore")
        .decode("ascii")
    )
    return folded.upper().strip()


@router.post("/recommend", response_model=RecommendResponse)
async def recommend_training(
    payload: RecommendRequest,
    session: AsyncSession = Depends(get_db),
    _user: CurrentUser = Depends(require_ml_access),
):
    employee = await resolve_employee_by_identity(
        session,
        payload.name_emp,
        payload.id_department,
        payload.occupation,
    )

    dept = employee.department
    department_name = _normalize_ml_text(
        dept.name_department if dept and dept.name_department else "UNKNOWN"
    )
    job = _normalize_ml_text(
        payload.occupation or employee.occupation or "UNKNOWN"
    )

    recommender = get_recommender()
    df = recommender.recommend(
        matricule=employee.id_emp,
        department=department_name,
        job=job,
    )

    items: list[RecommendationItem] = []
    if df is not None and not df.empty:
        for _, row in df.iterrows():
            items.append(
                RecommendationItem(
                    theme=str(row["THEME"]),
                    classe=str(row["CLASSE"]) if row.get("CLASSE") is not None else None,
                    score_final=float(row["Score final"]),
                    score_demo=float(row["Score froid groupe"]),
                    nb_ratings=int(row["Nb ratings"]),
                )
            )

    return RecommendResponse(
        id_emp=employee.id_emp,
        name_emp=employee.name_emp,
        name_department=dept.name_department if dept else department_name,
        recommendations=items,
    )
