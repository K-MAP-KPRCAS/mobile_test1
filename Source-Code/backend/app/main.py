from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.routers import health

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="REST API for TransitPulse – Workshop Machine Maintenance Tracker",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix=settings.api_v1_prefix)


@app.get("/")
def root() -> dict[str, str]:
    return {
        "message": "TransitPulse API is running",
        "docs": "/docs",
        "health": f"{settings.api_v1_prefix}/health",
    }
