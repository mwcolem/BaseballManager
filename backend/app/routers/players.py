import asyncio
from typing import Any

from fastapi import APIRouter, HTTPException, Query

from app.models.player import PlayerCompareData, PlayerCompareResponse
from app.models.trends import PlayerTrendsResponse
from app.services.espn_service import _normalize, get_cached_league
from app.services.fangraphs_service import get_war_map
from app.services.mlb_service import get_team_game_counts
from app.services.scoring_service import get_player_season, get_player_trends

router = APIRouter(prefix="/api/players", tags=["players"])


@router.get("/{player_id}/trends", response_model=PlayerTrendsResponse)
async def player_trends(
    player_id: int,
    days: int = Query(default=14, ge=1, le=30),
) -> PlayerTrendsResponse:
    return await get_player_trends(player_id, days)


@router.get("/{player_id}/season", response_model=PlayerTrendsResponse)
async def player_season(player_id: int) -> PlayerTrendsResponse:
    return await get_player_season(player_id)


@router.get("/compare", response_model=PlayerCompareResponse)
async def compare_players(
    a: int = Query(..., description="Player ID A"),
    b: int = Query(..., description="Player ID B"),
) -> PlayerCompareResponse:
    if a == b:
        raise HTTPException(status_code=400, detail="Player IDs must be different")

    league, war_map, game_counts = await asyncio.gather(
        asyncio.to_thread(get_cached_league),
        get_war_map(),
        get_team_game_counts(days=7),
    )

    all_players: dict[int, Any] = {}
    for team in league.teams:
        for p in team.roster:
            all_players[p.playerId] = p

    def to_compare(pid: int) -> PlayerCompareData:
        p = all_players.get(pid)
        if p is None:
            raise HTTPException(status_code=404, detail=f"Player {pid} not found on any roster")
        total = float(getattr(p, "total_points", 0) or 0)
        breakdown = (getattr(p, "stats", {}) or {}).get(0, {}).get("breakdown", {})
        eligible = list(getattr(p, "eligibleSlots", []))
        is_pitcher = bool({"SP", "RP", "P"} & set(eligible))
        games = int(breakdown.get("GS" if is_pitcher else "GP", 0) or breakdown.get("G", 0) or 0)
        avg = round(total / max(1, games or league.scoringPeriodId), 2)
        team_abbr = getattr(p, "proTeam", "FA")
        return PlayerCompareData(
            player_id=pid,
            name=p.name,
            position=getattr(p, "position", ""),
            team=team_abbr,
            avg_points=avg,
            total_points=total,
            war=war_map.get(_normalize(p.name)),
            games_this_week=game_counts.get(team_abbr, 0),
        )

    return PlayerCompareResponse(player_a=to_compare(a), player_b=to_compare(b))
