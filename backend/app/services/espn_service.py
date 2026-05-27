import asyncio
import unicodedata
from functools import lru_cache
from typing import Any, cast

from espn_api.baseball import League

from app.cache import cache
from app.config import settings
from app.models.player import PlayerResponse, RosterResponse

def _get_league() -> League:
    return League(
        league_id=settings.league_id,
        year=settings.year,
        espn_s2=settings.espn_s2,
        swid=settings.swid,
    )


@lru_cache(maxsize=1)
def _league_instance() -> League:
    return _get_league()


def _refresh_league() -> League:
    _league_instance.cache_clear()
    return _league_instance()


def get_cached_league() -> League:
    return _league_instance()


def _find_my_team(league: League) -> Any:
    for team in league.teams:
        if team.owners and any(
            settings.swid.strip("{}") in (owner.get("id", "") or "")
            for owner in team.owners
        ):
            return team
    return league.teams[0]


def _normalize(name: str) -> str:
    return unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode("ascii").lower().strip()


def _player_to_response(
    player: Any,
    current_scoring_period: int = 1,
    war_map: dict[str, float] | None = None,
) -> PlayerResponse:
    # espn-api already converts slot IDs → strings via its own POSITION_MAP
    eligible = list(getattr(player, "eligibleSlots", []))
    lineup_slot = getattr(player, "lineupSlot", "BE") or "BE"

    # espn-api computes total_points as stats[0]['points'] (season aggregate).
    # The stat dict uses 'points' as the key, not 'applied_total'.
    total_pts = float(getattr(player, "total_points", 0) or 0)

    # Use actual games played (breakdown keys are strings from STATS_MAP:
    # 'GS'=games started for pitchers, 'GP'=games played for hitters, 'G' as fallback).
    # Fall back to current_scoring_period if stats are unavailable.
    breakdown = (player.stats or {}).get(0, {}).get('breakdown', {})
    is_pitcher = bool({'SP', 'RP', 'P'} & set(eligible))
    games = int(breakdown.get('GS' if is_pitcher else 'GP', 0) or breakdown.get('G', 0) or 0)
    avg_pts = round(total_pts / max(1, games or current_scoring_period), 2)

    injury_status = getattr(player, "injuryStatus", None)
    injured = injury_status not in (None, "ACTIVE", "")

    war = war_map.get(_normalize(player.name)) if war_map else None

    return PlayerResponse(
        player_id=player.playerId,
        name=player.name,
        position=player.position,
        team=getattr(player, "proTeam", "FA"),
        lineup_slot=lineup_slot,
        eligible_slots=eligible,
        total_points=total_pts,
        avg_points=avg_pts,
        injured=injured,
        injury_status=injury_status if injured else None,
        war=war,
    )


async def get_roster() -> RosterResponse:
    cached = cache.get("roster")
    if cached:
        return cast(RosterResponse, cached)

    from app.services.fangraphs_service import get_war_map

    # Fetch fresh ESPN roster and FanGraphs WAR map in parallel.
    # _refresh_league clears the lru_cache so we always get current roster data.
    (league, war_map) = await asyncio.gather(
        asyncio.to_thread(_refresh_league),
        get_war_map(),
    )
    team = await asyncio.to_thread(_find_my_team, league)

    players = [_player_to_response(p, league.scoringPeriodId, war_map) for p in team.roster]
    response = RosterResponse(team_name=team.team_name, players=players)
    cache.set("roster", response, ttl=300)
    return response


async def refresh_league() -> None:
    await asyncio.to_thread(_refresh_league)
    cache.invalidate("roster")
