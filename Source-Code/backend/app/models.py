from datetime import date, datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel


class MachineStatus(str, Enum):
    operational = "operational"
    maintenance_due = "maintenance_due"
    under_maintenance = "under_maintenance"
    out_of_service = "out_of_service"
    retired = "retired"


class Machine(BaseModel):
    id: str
    asset_code: str
    name: str
    category: str
    location: str
    manufacturer: Optional[str] = None
    model_number: Optional[str] = None
    status: MachineStatus
    install_date: Optional[date] = None
    operating_hours: float = 0
    photo_url: Optional[str] = None
    notes: Optional[str] = None
    updated_at: datetime


class BreakdownSeverity(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


class BreakdownStatus(str, Enum):
    open = "open"
    in_progress = "in_progress"
    resolved = "resolved"
    closed = "closed"


class Breakdown(BaseModel):
    id: str
    machine_id: str
    title: str
    description: str
    severity: BreakdownSeverity
    status: BreakdownStatus
    reported_by: Optional[str] = None
    assigned_to: Optional[str] = None
    resolution_notes: Optional[str] = None
    resolved_at: Optional[datetime] = None
    created_at: datetime
