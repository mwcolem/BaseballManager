from fastapi import APIRouter, HTTPException

from app.cache import cache
from app.models.matchup import MatchupResponse
from app.services.matchup_service import get_current_matchup

router = APIRouter(prefix="/api/matchup", tags=["matchup"])


@router.get("/current", response_model=MatchupResponse)
async def current_matchup() -> MatchupResponse:
    try:
        return await get_current_matchup()
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/refresh", response_model=MatchupResponse)
async def refresh_matchup() -> MatchupResponse:
    cache.invalidate("matchup_current")
    try:
        return await get_current_matchup()
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
