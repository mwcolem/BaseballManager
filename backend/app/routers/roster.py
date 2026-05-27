from fastapi import APIRouter

from app.models.lineup import SuggestedLineupResponse
from app.models.player import RosterResponse
from app.services.espn_service import get_roster, refresh_league
from app.services.lineup_service import get_suggested_lineup

router = APIRouter(prefix="/api/roster", tags=["roster"])


@router.get("", response_model=RosterResponse)
async def roster() -> RosterResponse:
    return await get_roster()


@router.get("/suggested-lineup", response_model=SuggestedLineupResponse)
async def suggested_lineup() -> SuggestedLineupResponse:
    return await get_suggested_lineup()


@router.post("/refresh")
async def refresh() -> dict[str, str]:
    await refresh_league()
    return {"status": "refreshed"}
