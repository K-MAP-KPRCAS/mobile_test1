from fastapi import APIRouter, Depends

from app.core.security import CurrentUser, get_current_user

router = APIRouter(prefix="/me", tags=["Account"])


@router.get("")
def get_profile(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
    return user
