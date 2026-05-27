import asyncio
from datetime import date, timedelta
from typing import Any, cast

from app.cache import cache
from app.models.trends import DataPoint, PlayerTrendsResponse
from app.services.espn_service import get_cached_league


def _player_name_from_roster(league: Any, player_id: int) -> str | None:
    """Find a player's name from the already-loaded league team rosters."""
    for team in league.teams:
        for p in team.roster:
            if p.playerId == player_id:
                return str(p.name)
    return None


def _points_for_period(
    league: Any, player_id: int, scoring_period: int, matchup_period: int | None = None
) -> float:
    """
    Fetch one day's fantasy points via box_scores(matchup_period, scoring_period).
    Both arguments are required — espn-api silently ignores scoring_period when
    matchup_period is omitted. matchup_period must correspond to the week that
    contains scoring_period, otherwise ESPN returns data for the wrong period.
    """
    mp = matchup_period if matchup_period is not None else league.currentMatchupPeriod
    try:
        for box in league.box_scores(matchup_period=mp, scoring_period=scoring_period):
            home = getattr(box, "home_lineup", None) or []
            away = getattr(box, "away_lineup", None) or []
            for player in home + away:
                if player.playerId == player_id:
                    return float(getattr(player, "points", 0) or 0)
    except Exception:
        pass
    return 0.0


def _fetch_trends(player_id: int, days: int) -> PlayerTrendsResponse:
    league = get_cached_league()
    current_sp = league.scoringPeriodId
    today = date.today()

    # Free agents won't be on any team roster; still attempt to find them in box scores.
    player_name = _player_name_from_roster(league, player_id) or "Unknown"

    data: list[DataPoint] = []
    for offset in range(days, 0, -1):
        sp = current_sp - offset
        if sp < 1:
            continue
        point_date = today - timedelta(days=offset)
        pts = _points_for_period(league, player_id, sp)
        data.append(DataPoint(date=point_date.isoformat(), points=pts))

    return PlayerTrendsResponse(player_id=player_id, name=player_name, days=days, data=data)


async def get_player_trends(player_id: int, days: int = 14) -> PlayerTrendsResponse:
    cache_key = f"trends:{player_id}:{days}"
    cached = cache.get(cache_key)
    if cached:
        return cast(PlayerTrendsResponse, cached)

    result = await asyncio.to_thread(_fetch_trends, player_id, days)
    cache.set(cache_key, result, ttl=1800)
    return result


async def get_player_season(player_id: int) -> PlayerTrendsResponse:
    """Fetch all scoring periods YTD in parallel (≤10 concurrent ESPN calls)."""
    cache_key = f"season:{player_id}"
    cached = cache.get(cache_key)
    if cached:
        return cast(PlayerTrendsResponse, cached)

    league = get_cached_league()
    current_sp = int(league.scoringPeriodId)
    current_mp = int(league.currentMatchupPeriod)
    today = date.today()
    player_name = _player_name_from_roster(league, player_id) or "Unknown"

    # Map each scoring_period to the matchup_period (week) that contains it.
    # ESPN requires the correct matchup_period to return data for that scoring_period.
    sp_per_mp = current_sp / current_mp

    def sp_to_mp(sp: int) -> int:
        return min(int((sp - 1) / sp_per_mp) + 1, current_mp)

    sem = asyncio.Semaphore(10)

    async def fetch_day(sp: int) -> tuple[int, float]:
        async with sem:
            mp = sp_to_mp(sp)
            pts = await asyncio.to_thread(_points_for_period, league, player_id, sp, mp)
            return sp, pts

    results = await asyncio.gather(*[fetch_day(sp) for sp in range(1, current_sp + 1)])

    data = [
        DataPoint(
            date=(today - timedelta(days=current_sp - sp)).isoformat(),
            points=pts,
        )
        for sp, pts in sorted(results)
    ]

    result = PlayerTrendsResponse(player_id=player_id, name=player_name, days=current_sp, data=data)
    cache.set(cache_key, result, ttl=3600)
    return result
