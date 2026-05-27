import asyncio
from datetime import datetime, timezone
from typing import Any, cast

from app.cache import cache
from app.models.activity import RecentActivityResponse, TransactionItem
from app.services.espn_service import _normalize, get_cached_league

_ADD_ACTIONS = {"FA ADDED", "WAIVER ADDED"}
_DROP_ACTIONS = {"DROPPED"}


def _build_player_lookup(league: Any) -> dict[str, Any]:
    lookup: dict[str, Any] = {}
    for team in league.teams:
        for p in team.roster:
            lookup[_normalize(p.name)] = p
    return lookup


def _avg_points(player: Any, scoring_period: int) -> float:
    total = float(getattr(player, "total_points", 0) or 0)
    eligible = list(getattr(player, "eligibleSlots", []))
    is_pitcher = bool({"SP", "RP", "P"} & set(eligible))
    breakdown = (getattr(player, "stats", {}) or {}).get(0, {}).get("breakdown", {})
    games = int(breakdown.get("GS" if is_pitcher else "GP", 0) or breakdown.get("G", 0) or 0)
    return round(total / max(1, games or scoring_period), 2)


def _fetch_activity(fetch_size: int, war_map: dict[str, float]) -> list[TransactionItem]:
    league = get_cached_league()
    player_lookup = _build_player_lookup(league)
    raw = league.recent_activity(size=fetch_size)

    items: list[TransactionItem] = []
    for activity in raw:
        ts = datetime.fromtimestamp(activity.date / 1000, tz=timezone.utc).isoformat()
        for team, action, player_ref in activity.actions:
            if action not in _ADD_ACTIONS and action not in _DROP_ACTIONS:
                continue
            team_name = getattr(team, "team_name", str(team)) if team else "FA"
            name = getattr(player_ref, "name", str(player_ref)) if player_ref else "Unknown"

            pobj = player_lookup.get(_normalize(name))
            avg_pts: float | None = None
            war: float | None = None
            injury_status: str | None = None

            position: str | None = None
            if pobj is not None:
                avg_pts = _avg_points(pobj, league.scoringPeriodId)
                war = war_map.get(_normalize(name))
                inj = getattr(pobj, "injuryStatus", None)
                if inj and inj not in ("ACTIVE", ""):
                    injury_status = inj
                position = getattr(pobj, "position", None) or None

            items.append(TransactionItem(
                date=ts,
                team_name=team_name,
                action=action,
                player_name=name,
                position=position,
                avg_points=avg_pts,
                war=war,
                injury_status=injury_status,
            ))

    return items


async def get_recent_activity(size: int = 5) -> RecentActivityResponse:
    cache_key = f"activity:{size}"
    cached = cache.get(cache_key)
    if cached:
        return cast(RecentActivityResponse, cached)

    from app.services.fangraphs_service import get_war_map

    war_map = await get_war_map()
    items = await asyncio.to_thread(_fetch_activity, size * 4, war_map)
    result = RecentActivityResponse(transactions=items[:size])
    cache.set(cache_key, result, ttl=300)
    return result
