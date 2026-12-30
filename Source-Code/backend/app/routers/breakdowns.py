from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import CurrentUser, require_roles
from app.schemas import BreakdownCreate, BreakdownUpdate
from app.services.supabase_service import SupabaseService

router = APIRouter(prefix="/breakdowns", tags=["Breakdowns"])
service = SupabaseService()


@router.get("")
def list_breakdowns(user: CurrentUser = Depends(require_roles("admin", "technician", "staff"))):
    if not user.workshop_id:
        return []
    return service.list_for_workshop("breakdowns", user.workshop_id)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_breakdown(
    payload: BreakdownCreate,
    user: CurrentUser = Depends(require_roles("admin", "technician", "staff")),
):
    payload_data = payload.model_dump(mode="json")
    payload_data["workshop_id"] = user.workshop_id
    return service.create("breakdowns", {**payload_data, "reported_by": user.id})


@router.patch("/{breakdown_id}")
def update_breakdown(
    breakdown_id: str,
    payload: BreakdownUpdate,
    user: CurrentUser = Depends(require_roles("admin", "technician")),
):
    if not user.workshop_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Record not found.")
    service.get_for_workshop("breakdowns", breakdown_id, user.workshop_id)
    return service.update("breakdowns", breakdown_id, payload.model_dump(mode="json", exclude_unset=True))
