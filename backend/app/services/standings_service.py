import asyncio
from typing import cast

from app.cache import cache
from app.models.standing import StandingsResponse, TeamStanding
from app.services.espn_service import _find_my_team, get_cached_league


def _fetch_standings() -> StandingsResponse:
    league = get_cached_league()
    my_team = _find_my_team(league)

    teams = []
    for t in sorted(league.teams, key=lambda x: x.standing):
        pts = 0.0
        for m in t.schedule:
            if m.home_team.team_id == t.team_id:
                pts += float(m.home_final_score or 0)
            else:
                pts += float(m.away_final_score or 0)
        teams.append(TeamStanding(
            rank=int(t.standing),
            team_name=t.team_name,
            wins=int(t.wins),
            losses=int(t.losses),
            ties=int(t.ties),
            points_for=round(pts, 1),
            is_my_team=t.team_id == my_team.team_id,
        ))

    return StandingsResponse(teams=teams)


async def get_standings() -> StandingsResponse:
    cached = cache.get("standings")
    if cached:
        return cast(StandingsResponse, cached)
    result = await asyncio.to_thread(_fetch_standings)
    cache.set("standings", result, ttl=3600)
    return result
