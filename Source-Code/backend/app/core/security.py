from typing import Literal

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.core.config import settings
from app.db.supabase import get_supabase_client

UserRole = Literal["admin", "technician", "staff"]

bearer_scheme = HTTPBearer(auto_error=False)


class CurrentUser(BaseModel):
    id: str
    email: str = ""
    full_name: str = ""
    role: UserRole = "staff"
    workshop_id: str | None = None


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> CurrentUser:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer access token.",
        )

    token = credentials.credentials
    if not settings.supabase_jwt_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication secret is not configured on the server.",
        )

    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            options={"verify_aud": False},
        )
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Access token has expired.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid access token.",
        ) from exc

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token subject is missing.",
        )

    role: UserRole = "staff"
    full_name = ""
    email = str(payload.get("email", ""))
    workshop_id: str | None = None

    client = get_supabase_client()
    if client is not None:
        resp = (
            client.table("profiles")
            .select("role, full_name, email, is_active, workshop_id")
            .eq("id", user_id)
            .single()
            .execute()
        )
        profile = resp.data
        if profile:
            if not profile.get("is_active", True):
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="User account is inactive.",
                )
            role = profile.get("role", "staff")
            full_name = profile.get("full_name", "")
            email = profile.get("email", email)
            workshop_id = profile.get("workshop_id")

    return CurrentUser(
        id=user_id,
        email=email,
        full_name=full_name,
        role=role,
        workshop_id=workshop_id,
    )


def require_roles(*allowed_roles: UserRole):
    def _checker(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires one of roles: {', '.join(allowed_roles)}.",
            )
        return user

    return _checker
