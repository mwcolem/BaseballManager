import asyncio
from typing import Any, cast

from app.cache import cache
from app.models.matchup import MatchupPlayer, MatchupResponse, MatchupTeam
from app.services.espn_service import get_cached_league, _find_my_team

ACTIVE_SLOTS = frozenset({
    "C", "1B", "2B", "3B", "SS", "OF", "2B/SS", "1B/3B", "LF", "CF", "RF", "DH", "UTIL", "IF",
    "SP", "RP", "P",
})


def _bp_projected(bp: Any, scoring_period_id: int) -> float:
    """Extract projected points from a BoxPlayer's stats dict."""
    stats = getattr(bp, "stats", {}) or {}
    for key in (scoring_period_id, str(scoring_period_id)):
        if key in stats:
            return float(stats[key].get("projected_points", 0) or 0)
    return float(getattr(bp, "projected_points", 0) or 0)


def _build_team(lineup: list[Any], team_name: str, score: float, scoring_period_id: int) -> MatchupTeam:
    players = []
    projected_total = 0.0
    for bp in lineup:
        slot = getattr(bp, "lineupSlot", "BE") or "BE"
        pts = float(getattr(bp, "points", 0) or 0)
        proj = _bp_projected(bp, scoring_period_id)
        players.append(MatchupPlayer(
            player_id=int(getattr(bp, "playerId", 0)),
            name=getattr(bp, "name", ""),
            position=getattr(bp, "position", ""),
            lineup_slot=slot,
            points=pts,
            projected_points=proj,
        ))
        if slot in ACTIVE_SLOTS:
            projected_total += proj

    return MatchupTeam(
        team_name=team_name,
        score=float(score or 0),
        projected_score=round(projected_total, 2),
        players=players,
    )


def _fetch_matchup() -> MatchupResponse:
    league = get_cached_league()
    my_team = _find_my_team(league)
    period = league.currentMatchupPeriod

    boxes = league.box_scores(matchup_period=period)

    my_box = None
    for box in boxes:
        ht = getattr(box, "home_team", None)
        at = getattr(box, "away_team", None)
        if (ht and getattr(ht, "team_id", None) == my_team.team_id) or \
           (at and getattr(at, "team_id", None) == my_team.team_id):
            my_box = box
            break

    if not my_box:
        raise ValueError("No matchup found for current period")

    home_team = getattr(my_box, "home_team", None)
    is_home = home_team and getattr(home_team, "team_id", None) == my_team.team_id

    my_lineup  = getattr(my_box, "home_lineup" if is_home else "away_lineup", []) or []
    opp_lineup = getattr(my_box, "away_lineup" if is_home else "home_lineup", []) or []
    my_score   = float(getattr(my_box, "home_score" if is_home else "away_score", 0) or 0)
    opp_score  = float(getattr(my_box, "away_score" if is_home else "home_score", 0) or 0)

    opp_team_obj = getattr(my_box, "away_team" if is_home else "home_team", None)
    opp_name = getattr(opp_team_obj, "team_name", "Opponent") if opp_team_obj else "Opponent"

    sp = league.scoringPeriodId
    my_data  = _build_team(my_lineup,  my_team.team_name, my_score,  sp)
    opp_data = _build_team(opp_lineup, opp_name,          opp_score, sp)

    total = my_data.score + opp_data.score
    win_prob = round(my_data.score / total, 3) if total > 0 else 0.5

    return MatchupResponse(
        matchup_period=period,
        my_team=my_data,
        opponent=opp_data,
        win_probability=win_prob,
    )


async def get_current_matchup() -> MatchupResponse:
    cached = cache.get("matchup_current")
    if cached:
        return cast(MatchupResponse, cached)

    result = await asyncio.to_thread(_fetch_matchup)
    cache.set("matchup_current", result, ttl=300)
    return result
