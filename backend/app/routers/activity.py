from fastapi import APIRouter

from app.models.activity import RecentActivityResponse
from app.services.activity_service import get_recent_activity

router = APIRouter(prefix="/api/activity", tags=["activity"])


@router.get("/recent", response_model=RecentActivityResponse)
async def recent_activity() -> RecentActivityResponse:
    return await get_recent_activity(size=5)
