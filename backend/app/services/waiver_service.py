import asyncio
from typing import Any, cast

from app.cache import cache
from app.models.waiver import FreeAgent, PositionGroup, WaiverRecommendation, WaiverResponse
from app.services.espn_service import get_cached_league, get_roster

# Recommendations to surface per position group (OF and SP get more)
POSITION_LIMITS: dict[str, int] = {
    "C": 5, "1B": 5, "2B": 5, "3B": 5, "SS": 5,
    "OF": 8, "SP": 8, "RP": 5,
}

# Player.position string → group key
POSITION_TO_GROUP: dict[str, str] = {
    "C": "C",
    "1B": "1B", "2B": "2B", "3B": "3B", "SS": "SS",
    "OF": "OF", "LF": "OF", "CF": "OF", "RF": "OF",
    "SP": "SP",
    "RP": "RP", "P": "RP",
}

# Which eligible_slot strings belong to each group (for finding roster drop candidates)
GROUP_SLOTS: dict[str, frozenset[str]] = {
    "C":  frozenset({"C"}),
    "1B": frozenset({"1B", "1B/3B"}),
    "2B": frozenset({"2B", "2B/SS"}),
    "3B": frozenset({"3B", "1B/3B"}),
    "SS": frozenset({"SS", "2B/SS"}),
    "OF": frozenset({"OF", "LF", "CF", "RF"}),
    "SP": frozenset({"SP"}),
    "RP": frozenset({"RP", "P"}),
}


def _fa_to_model(player: Any, scoring_period: int) -> FreeAgent:
    eligible = list(getattr(player, "eligibleSlots", []))
    total_pts = float(getattr(player, "total_points", 0) or 0)
    breakdown = (player.stats or {}).get(0, {}).get("breakdown", {})
    is_pitcher = bool({"SP", "RP", "P"} & set(eligible))
    games = int(breakdown.get("GS" if is_pitcher else "GP", 0) or breakdown.get("G", 0) or 0)
    avg_pts = round(total_pts / max(1, games or scoring_period), 2)
    return FreeAgent(
        player_id=player.playerId,
        name=player.name,
        position=getattr(player, "position", ""),
        team=getattr(player, "proTeam", "FA"),
        eligible_slots=eligible,
        total_points=total_pts,
        avg_points=avg_pts,
        percent_owned=round(float(getattr(player, "percent_owned", 0) or 0), 1),
    )


async def get_waiver_recommendations() -> WaiverResponse:
    cache_key = "waiver_recommendations"
    cached = cache.get(cache_key)
    if cached:
        return cast(WaiverResponse, cached)

    league = get_cached_league()
    roster, fa_raw = await asyncio.gather(
        get_roster(),
        asyncio.to_thread(league.free_agents, size=150),
    )

    scoring_period = league.scoringPeriodId
    free_agents = sorted(
        [_fa_to_model(p, scoring_period) for p in fa_raw],
        key=lambda p: p.avg_points,
        reverse=True,
    )

    # Bucket FAs by position group (use primary position, skip unknowns)
    fa_by_group: dict[str, list[FreeAgent]] = {g: [] for g in POSITION_LIMITS}
    for fa in free_agents:
        group = POSITION_TO_GROUP.get(fa.position)
        if group and group in fa_by_group:
            fa_by_group[group].append(fa)

    # Bucket roster players by position group (a player may appear in multiple groups)
    roster_by_group: dict[str, list[Any]] = {g: [] for g in POSITION_LIMITS}
    for p in roster.players:
        for group, slots in GROUP_SLOTS.items():
            if slots & set(p.eligible_slots):
                roster_by_group[group].append(p)

    groups: list[PositionGroup] = []
    for pos, limit in POSITION_LIMITS.items():
        roster_at_pos = roster_by_group.get(pos, [])
        if not roster_at_pos:
            continue

        # Suggest dropping the weakest roster player at this position
        weakest = min(roster_at_pos, key=lambda p: p.avg_points)

        recommendations: list[WaiverRecommendation] = []
        seen: set[int] = set()
        for fa in fa_by_group.get(pos, []):
            if fa.player_id in seen:
                continue
            delta = round(fa.avg_points - weakest.avg_points, 2)
            if delta <= 0:
                break  # list is sorted descending; no further improvement possible
            seen.add(fa.player_id)
            recommendations.append(WaiverRecommendation(
                add=fa,
                drop_name=weakest.name,
                drop_player_id=weakest.player_id,
                drop_avg_points=weakest.avg_points,
                points_delta=delta,
            ))
            if len(recommendations) >= limit:
                break

        if recommendations:
            groups.append(PositionGroup(position=pos, recommendations=recommendations))

    result = WaiverResponse(groups=groups)
    cache.set(cache_key, result, ttl=1800)
    return result
