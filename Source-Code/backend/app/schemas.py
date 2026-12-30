from datetime import date, datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, Field

from app.models import BreakdownSeverity, BreakdownStatus, MachineStatus


class MaintenanceStatus(str, Enum):
    scheduled = "scheduled"
    in_progress = "in_progress"
    completed = "completed"
    overdue = "overdue"
    cancelled = "cancelled"


class MachineCreate(BaseModel):
    asset_code: str = Field(min_length=1, max_length=50)
    name: str = Field(min_length=1, max_length=120)
    category: str = Field(default="General", max_length=80)
    location: str = Field(default="", max_length=120)
    manufacturer: Optional[str] = Field(default=None, max_length=120)
    model_number: Optional[str] = Field(default=None, max_length=120)
    status: MachineStatus = MachineStatus.operational
    install_date: Optional[date] = None
    operating_hours: float = Field(default=0, ge=0)
    photo_url: Optional[str] = None
    notes: Optional[str] = None


class MachineUpdate(BaseModel):
    asset_code: Optional[str] = Field(default=None, min_length=1, max_length=50)
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    category: Optional[str] = Field(default=None, max_length=80)
    location: Optional[str] = Field(default=None, max_length=120)
    manufacturer: Optional[str] = Field(default=None, max_length=120)
    model_number: Optional[str] = Field(default=None, max_length=120)
    status: Optional[MachineStatus] = None
    install_date: Optional[date] = None
    operating_hours: Optional[float] = Field(default=None, ge=0)
    photo_url: Optional[str] = None
    notes: Optional[str] = None


class MaintenanceCreate(BaseModel):
    machine_id: str
    title: str = Field(min_length=1, max_length=120)
    description: Optional[str] = None
    interval_days: int = Field(gt=0)
    last_serviced_date: Optional[date] = None
    next_due_date: date
    reminder_days_before: int = Field(default=3, ge=0)
    assigned_technician_id: Optional[str] = None
    status: MaintenanceStatus = MaintenanceStatus.scheduled
    is_active: bool = True


class MaintenanceUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = None
    interval_days: Optional[int] = Field(default=None, gt=0)
    last_serviced_date: Optional[date] = None
    next_due_date: Optional[date] = None
    reminder_days_before: Optional[int] = Field(default=None, ge=0)
    assigned_technician_id: Optional[str] = None
    status: Optional[MaintenanceStatus] = None
    is_active: Optional[bool] = None


class BreakdownCreate(BaseModel):
    machine_id: str
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(min_length=1)
    severity: BreakdownSeverity = BreakdownSeverity.medium
    photo_url: Optional[str] = None


class BreakdownUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, min_length=1)
    severity: Optional[BreakdownSeverity] = None
    status: Optional[BreakdownStatus] = None
    assigned_to: Optional[str] = None
    resolution_notes: Optional[str] = None
    photo_url: Optional[str] = None
    resolved_at: Optional[datetime] = None


class ServiceCreate(BaseModel):
    machine_id: str
    schedule_id: Optional[str] = None
    service_date: date
    summary: str = Field(min_length=1)
    parts_replaced: Optional[str] = None
    remarks: Optional[str] = None
    cost: float = Field(default=0, ge=0)
    duration_minutes: int = Field(default=0, ge=0)
    status_after: MachineStatus = MachineStatus.operational
