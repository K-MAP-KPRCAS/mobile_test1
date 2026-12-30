from fastapi import APIRouter, Depends, status

from app.core.security import CurrentUser, require_roles
from app.schemas import MaintenanceCreate, MaintenanceUpdate, ServiceCreate
from app.services.supabase_service import SupabaseService

router = APIRouter(prefix="/maintenance", tags=["Maintenance"])
service = SupabaseService()


@router.get("/schedules")
def list_schedules(user: CurrentUser = Depends(require_roles("admin", "technician", "staff"))):
    return service.list("maintenance_schedules")


@router.post("/schedules", status_code=status.HTTP_201_CREATED)
def create_schedule(
    payload: MaintenanceCreate,
    user: CurrentUser = Depends(require_roles("admin")),
):
    payload_data = payload.model_dump(mode="json")
    payload_data["workshop_id"] = user.workshop_id
    return service.create("maintenance_schedules", {**payload_data, "created_by": user.id})


@router.patch("/schedules/{schedule_id}")
def update_schedule(
    schedule_id: str,
    payload: MaintenanceUpdate,
    user: CurrentUser = Depends(require_roles("admin")),
):
    return service.update(
        "maintenance_schedules",
        schedule_id,
        payload.model_dump(mode="json", exclude_unset=True),
    )


@router.get("/services")
def list_services(user: CurrentUser = Depends(require_roles("admin", "technician", "staff"))):
    return service.list("service_records")


@router.post("/services", status_code=status.HTTP_201_CREATED)
def create_service(
    payload: ServiceCreate,
    user: CurrentUser = Depends(require_roles("admin", "technician")),
):
    payload_data = payload.model_dump(mode="json")
    payload_data["workshop_id"] = user.workshop_id
    return service.create(
        "service_records",
        {**payload_data, "technician_id": user.id},
    )
