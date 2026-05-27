"""Shared fixtures and mock espn-api objects."""
from typing import Any
from unittest.mock import MagicMock
import pytest

from app.cache import TTLCache


# ---------------------------------------------------------------------------
# Fake espn-api object builders
# ---------------------------------------------------------------------------

def make_player(
    player_id: int = 1,
    name: str = "Test Player",
    position: str = "OF",
    lineup_slot: str = "OF",
    eligible_slots: list[str] | None = None,
    total_points: float = 100.0,
    games_played: int = 50,
    injury_status: str | None = None,
    pro_team: str = "LAD",
) -> Any:
    p = MagicMock()
    p.playerId = player_id
    p.name = name
    p.position = position
    p.lineupSlot = lineup_slot
    p.eligibleSlots = eligible_slots or [lineup_slot, "UTIL", "BE"]
    p.total_points = total_points
    p.injuryStatus = injury_status
    p.injured = injury_status is not None and injury_status not in ("ACTIVE", "")
    p.proTeam = pro_team
    p.stats = {0: {"points": total_points, "breakdown": {"GP": games_played}}}
    return p


def make_sp(
    player_id: int = 10,
    name: str = "Test Pitcher",
    total_points: float = 80.0,
    games_started: int = 10,
    injury_status: str | None = None,
    pro_team: str = "LAD",
) -> Any:
    p = MagicMock()
    p.playerId = player_id
    p.name = name
    p.position = "SP"
    p.lineupSlot = "SP"
    p.eligibleSlots = ["SP", "P", "BE"]
    p.total_points = total_points
    p.injuryStatus = injury_status
    p.injured = injury_status is not None and injury_status not in ("ACTIVE", "")
    p.proTeam = pro_team
    p.stats = {0: {"points": total_points, "breakdown": {"GS": games_started}}}
    return p


def make_team(
    team_id: int = 1,
    team_name: str = "Test Team",
    owners: list[dict[str, str]] | None = None,
    roster: list[Any] | None = None,
    standing: int = 1,
    wins: int = 5,
    losses: int = 3,
    ties: int = 0,
    schedule: list[Any] | None = None,
) -> Any:
    t = MagicMock()
    t.team_id = team_id
    t.team_name = team_name
    t.owners = owners or [{"id": "test-swid"}]
    t.roster = roster or []
    t.standing = standing
    t.wins = wins
    t.losses = losses
    t.ties = ties
    t.schedule = schedule or []
    return t


def make_league(
    teams: list[Any] | None = None,
    scoring_period_id: int = 63,
    current_matchup_period: int = 9,
) -> Any:
    lg = MagicMock()
    lg.teams = teams or []
    lg.scoringPeriodId = scoring_period_id
    lg.currentMatchupPeriod = current_matchup_period
    return lg


@pytest.fixture()
def fresh_cache() -> TTLCache:
    """Return an isolated TTLCache instance for each test."""
    return TTLCache()
