from fastapi import APIRouter

from app.core.config import settings
from app.db.supabase import get_supabase_client

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check() -> dict[str, str | bool]:
    supabase_configured = get_supabase_client() is not None
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.environment,
        "supabase_configured": supabase_configured,
    }
