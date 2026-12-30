from fastapi import APIRouter, Depends, status

from app.core.security import CurrentUser, require_roles
from app.schemas import MachineCreate, MachineUpdate
from app.services.supabase_service import SupabaseService

router = APIRouter(prefix="/machines", tags=["Machines"])
service = SupabaseService()


@router.get("")
def list_machines(user: CurrentUser = Depends(require_roles("admin", "technician", "staff"))):
    return service.list("machines")


@router.get("/{machine_id}")
def get_machine(
    machine_id: str,
    user: CurrentUser = Depends(require_roles("admin", "technician", "staff")),
):
    return service.get("machines", machine_id)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_machine(
    payload: MachineCreate,
    user: CurrentUser = Depends(require_roles("admin")),
):
    payload_data = payload.model_dump(mode="json")
    payload_data["workshop_id"] = user.workshop_id
    return service.create("machines", {**payload_data, "created_by": user.id})


@router.patch("/{machine_id}")
def update_machine(
    machine_id: str,
    payload: MachineUpdate,
    user: CurrentUser = Depends(require_roles("admin", "technician")),
):
    changes = payload.model_dump(mode="json", exclude_unset=True)
    return service.update("machines", machine_id, changes)


@router.delete("/{machine_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_machine(
    machine_id: str,
    user: CurrentUser = Depends(require_roles("admin")),
):
    service.delete("machines", machine_id)
