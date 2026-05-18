from fastapi import Depends, HTTPException, status

from app.dependencies import CurrentUser, get_current_user


def require_ml_access(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    """F001 ML recommendations: directors and management roles (not participants)."""
    if user.role == "1":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Les recommandations ML sont réservées au directeur",
        )
    return user
