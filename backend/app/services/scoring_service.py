import asyncio
from datetime import date, timedelta

from app.cache import cache
from app.models.trends import DataPoint, PlayerTrendsResponse
from app.services.espn_service import get_cached_league


def _player_name_from_roster(league, player_id: int) -> str | None:
    """Find a player's name from the already-loaded league team rosters."""
    for team in league.teams:
        for p in team.roster:
            if p.playerId == player_id:
                return p.name
    return None


def _points_for_period(league, player_id: int, scoring_period: int) -> float:
    """
    Fetch one day's fantasy points via box_scores(matchup_period, scoring_period).
    Both arguments are required — espn-api silently ignores scoring_period when
    matchup_period is omitted and falls back to the current week for both values,
    which would make every historical data point return today's score.
    """
    try:
        for box in league.box_scores(
            matchup_period=league.currentMatchupPeriod,
            scoring_period=scoring_period,
        ):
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
        return cached

    result = await asyncio.to_thread(_fetch_trends, player_id, days)
    cache.set(cache_key, result, ttl=1800)
    return result
