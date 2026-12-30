from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from typing import Optional

from app.core.security import CurrentUser, require_roles
from app.services.supabase_service import SupabaseService

router = APIRouter(prefix="/service-types", tags=["Service Types"])
service = SupabaseService()


class ServiceTypeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: Optional[str] = None
    default_interval_days: Optional[int] = Field(default=None, gt=0)
    is_active: bool = True


@router.get("")
def list_service_types(
    user: CurrentUser = Depends(require_roles("admin", "technician", "staff")),
):
    if not user.workshop_id:
        return []
    rows = service.list("service_types")
    return [row for row in rows if row.get("workshop_id") == user.workshop_id]


@router.post("")
def create_service_type(
    payload: ServiceTypeCreate,
    user: CurrentUser = Depends(require_roles("admin")),
):
    if not user.workshop_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The user has no workshop.",
        )
    return service.create(
        "service_types",
        {**payload.model_dump(mode="json"), "workshop_id": user.workshop_id},
    )
