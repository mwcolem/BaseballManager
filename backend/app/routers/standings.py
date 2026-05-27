from fastapi import APIRouter

from app.cache import cache
from app.models.standing import StandingsResponse
from app.services.standings_service import get_standings

router = APIRouter(prefix="/api/standings", tags=["standings"])


@router.get("", response_model=StandingsResponse)
async def standings() -> StandingsResponse:
    return await get_standings()


@router.post("/refresh", response_model=StandingsResponse)
async def refresh_standings() -> StandingsResponse:
    cache.invalidate("standings")
    return await get_standings()
