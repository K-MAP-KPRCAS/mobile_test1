from fastapi import APIRouter, Depends, HTTPException, status
from datetime import datetime, timezone

from app.core.security import CurrentUser, get_current_user
from app.services.supabase_service import SupabaseService
router = APIRouter(prefix="/notifications", tags=["Notifications"])
service = SupabaseService()


@router.get("")
def list_notifications(user: CurrentUser = Depends(get_current_user)):
    rows = service.list_for_workshop("notifications", user.workshop_id) if user.workshop_id else []
    return [row for row in rows if row.get("recipient_id") == user.id]


@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    notification = service.get("notifications", notification_id)
    if (
        notification.get("recipient_id") != user.id
        or (user.workshop_id and notification.get("workshop_id") != user.workshop_id)
    ):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    return service.update(
        "notifications",
        notification_id,
        {"status": "read", "read_at": datetime.now(timezone.utc).isoformat()},
    )


@router.post("/sync")
def sync_reminders(
    user: CurrentUser = Depends(get_current_user),
):
    if not user.workshop_id:
        return {"created": 0, "notifications": []}

    client = service._client()
    today = datetime.now(timezone.utc).date()
    created: list[dict] = []

    schedules = (
        client.table("maintenance_schedules")
        .select("id,title,next_due_date,status,machine_id,machines(name)")
        .eq("workshop_id", user.workshop_id)
        .eq("is_active", True)
        .execute()
    )

    for schedule in schedules.data or []:
        due = schedule.get("next_due_date")
        if not due:
            continue
        due_date = datetime.strptime(due, "%Y-%m-%d").date()
        overdue = due_date < today
        days = (due_date - today).days
        if not overdue and (days < 0 or days > 7):
            continue

        machine = schedule.get("machines") or {}
        if isinstance(machine, list):
            machine = machine[0] if machine else {}
        kind = "maintenance_due"
        title = "Overdue maintenance" if overdue else "Upcoming maintenance"
        message = f"{machine.get('name', 'Machine')}: {schedule.get('title', 'Service is due')}"
        source_key = f"{kind}:{schedule['id']}:{due}"

        rows = (
            client.table("notifications")
            .upsert({
                "workshop_id": user.workshop_id,
                "recipient_id": user.id,
                "type": kind,
                "title": title,
                "message": message,
                "entity_type": "maintenance_schedule",
                "entity_id": schedule["id"],
                "source_key": source_key,
            }, on_conflict="recipient_id,source_key")
            .execute()
        )
        if rows.data:
            created.extend(rows.data)

    breakdowns = (
        client.table("breakdowns")
        .select("id,title,severity,status,machine_id,machines(name)")
        .eq("workshop_id", user.workshop_id)
        .neq("status", "closed")
        .neq("status", "resolved")
        .execute()
    )

    for breakdown in breakdowns.data or []:
        machine = breakdown.get("machines") or {}
        if isinstance(machine, list):
            machine = machine[0] if machine else {}
        source_key = f"breakdown_reported:{breakdown['id']}"
        rows = (
            client.table("notifications")
            .upsert({
                "workshop_id": user.workshop_id,
                "recipient_id": user.id,
                "type": "breakdown_reported",
                "title": "New breakdown report",
                "message": f"{machine.get('name', 'Machine')}: {breakdown.get('title', 'Issue reported')}",
                "entity_type": "breakdown",
                "entity_id": breakdown["id"],
                "source_key": source_key,
            }, on_conflict="recipient_id,source_key")
            .execute()
        )
        if rows.data:
            created.extend(rows.data)

    return {"created": len(created), "notifications": created}
