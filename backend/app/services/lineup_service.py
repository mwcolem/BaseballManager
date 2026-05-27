import asyncio
from typing import cast

from app.cache import cache
from app.models.lineup import LineupSuggestion, SuggestedLineupResponse
from app.models.player import PlayerResponse
from app.services.espn_service import get_roster
from app.services.mlb_service import get_pitcher_schedule, get_team_game_counts

ACTIVE_SLOTS = frozenset({
    "C", "1B", "2B", "3B", "SS", "OF", "2B/SS", "1B/3B", "LF", "CF", "RF", "DH", "UTIL", "IF",
    "SP", "RP", "P",
})


async def get_suggested_lineup() -> SuggestedLineupResponse:
    cache_key = "suggested_lineup"
    cached = cache.get(cache_key)
    if cached:
        return cast(SuggestedLineupResponse, cached)

    roster, pitcher_schedule, game_counts = await asyncio.gather(
        get_roster(),
        get_pitcher_schedule(days=7),
        get_team_game_counts(days=7),
    )

    # Probable starts this week, keyed by player_id
    starts_count: dict[int, int] = {}
    for s in pitcher_schedule.starts:
        starts_count[s.player_id] = starts_count.get(s.player_id, 0) + 1

    def week_score(player: PlayerResponse, slot: str) -> float:
        """Expected fantasy-point output for the upcoming 7-day period."""
        if slot == "SP":
            return starts_count.get(player.player_id, 0) * player.avg_points
        return game_counts.get(player.team, 0) * player.avg_points

    active_players = [p for p in roster.players if p.lineup_slot in ACTIVE_SLOTS]
    bench_players = [p for p in roster.players if p.lineup_slot == "BE"]

    suggestions: list[LineupSuggestion] = []
    moved_ids: set[int] = set()

    for active in active_players:
        active_score = week_score(active, active.lineup_slot)

        candidates = [
            b for b in bench_players
            if b.player_id not in moved_ids
            and active.lineup_slot in b.eligible_slots
            and week_score(b, active.lineup_slot) > active_score
        ]
        if not candidates:
            continue

        best = max(candidates, key=lambda c: week_score(c, active.lineup_slot))

        if active.lineup_slot == "SP":
            best_starts = starts_count.get(best.player_id, 0)
            active_starts = starts_count.get(active.player_id, 0)
            reason = (
                f"Start {best.name} — {best_starts} probable start{'s' if best_starts != 1 else ''} this week; "
                f"{active.name} has {active_starts}"
            )
        else:
            best_games = game_counts.get(best.team, 0)
            active_games = game_counts.get(active.team, 0)
            reason = (
                f"Start {best.name} — {best.team} plays {best_games} game{'s' if best_games != 1 else ''} this week; "
                f"{active.name}'s team ({active.team}) plays {active_games}"
            )

        suggestions.append(LineupSuggestion(
            player_id=best.player_id,
            player_name=best.name,
            current_slot="BE",
            suggested_slot=active.lineup_slot,
            reason=reason,
        ))
        moved_ids.add(best.player_id)

    notes: list[str] = []
    active_with_output = sum(1 for p in active_players if week_score(p, p.lineup_slot) > 0)
    total_active = len(active_players)
    if suggestions:
        notes.append(
            f"{active_with_output}/{total_active} active players have games or starts this week before these changes."
        )
    else:
        notes.append("Lineup looks optimized for the week ahead.")

    projected = round(sum(week_score(p, p.lineup_slot) for p in active_players), 1)
    result = SuggestedLineupResponse(suggestions=suggestions, notes=notes, projected_score=projected)
    cache.set(cache_key, result, ttl=1800)
    return result
