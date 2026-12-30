from fastapi import APIRouter, Depends, HTTPException, status
from datetime import datetime, timezone

from app.core.security import CurrentUser, get_current_user
from app.services.supabase_service import SupabaseService

router = APIRouter(prefix="/notifications", tags=["Notifications"])
service = SupabaseService()


@router.get("")
def list_notifications(user: CurrentUser = Depends(get_current_user)):
    rows = service.list("notifications")
    return [row for row in rows if row.get("recipient_id") == user.id]


@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    user: CurrentUser = Depends(get_current_user),
):
    notification = service.get("notifications", notification_id)
    if notification.get("recipient_id") != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    return service.update(
        "notifications",
        notification_id,
        {"status": "read", "read_at": datetime.now(timezone.utc).isoformat()},
    )
