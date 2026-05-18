import os
import sys
from pathlib import Path

from fastapi import HTTPException, status

_recommender = None
_init_error: str | None = None

ML_PROJECTS_DIR = Path(__file__).resolve().parents[3] / "mlfatma" / "Projects"


def _default_csv_path() -> Path:
    return ML_PROJECTS_DIR / "data" / "training.csv"


def get_recommender():
    """Lazy-load TrainingRecommender (pandas/sklearn)."""
    global _recommender, _init_error
    if _recommender is not None:
        return _recommender
    if _init_error is not None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=_init_error,
        )

    data_path = os.getenv("RECO_INPUT_PATH", "").strip()
    if not data_path:
        data_path = str(_default_csv_path())
    if not Path(data_path).is_file():
        _init_error = (
            "Fichier de données ML introuvable. Définissez RECO_INPUT_PATH dans backend/.env "
            f"(attendu: {data_path})"
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=_init_error,
        )

    projects_dir = str(ML_PROJECTS_DIR)
    if projects_dir not in sys.path:
        sys.path.insert(0, projects_dir)

    try:
        os.environ.setdefault("RECO_INPUT_PATH", data_path)
        from recommender import TrainingRecommender

        _recommender = TrainingRecommender(data_path=data_path)
        return _recommender
    except Exception as exc:
        _init_error = f"Impossible d'initialiser le moteur ML: {exc}"
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=_init_error,
        ) from exc
