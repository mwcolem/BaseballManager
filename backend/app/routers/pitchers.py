from fastapi import APIRouter, Query

from app.models.schedule import PitcherScheduleResponse
from app.services.mlb_service import get_pitcher_schedule

router = APIRouter(prefix="/api/pitchers", tags=["pitchers"])


@router.get("/schedule", response_model=PitcherScheduleResponse)
async def pitcher_schedule(days: int = Query(default=7, ge=1, le=14)) -> PitcherScheduleResponse:
    return await get_pitcher_schedule(days)
