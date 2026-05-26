from fastapi import APIRouter, Query

from app.models.trends import PlayerTrendsResponse
from app.services.scoring_service import get_player_trends

router = APIRouter(prefix="/api/players", tags=["players"])


@router.get("/{player_id}/trends", response_model=PlayerTrendsResponse)
async def player_trends(
    player_id: int,
    days: int = Query(default=14, ge=1, le=30),
):
    return await get_player_trends(player_id, days)
