"""HTTP-level tests for all API routes using FastAPI TestClient."""
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.activity import RecentActivityResponse, TransactionItem
from app.models.lineup import SuggestedLineupResponse
from app.models.matchup import MatchupResponse, MatchupTeam
from app.models.player import PlayerResponse, RosterResponse
from app.models.schedule import PitcherScheduleResponse
from app.models.standing import StandingsResponse, TeamStanding
from app.models.waiver import WaiverResponse


@pytest.fixture()
def client() -> TestClient:
    return TestClient(app)


def _player_response(**kwargs: object) -> PlayerResponse:
    defaults: dict[str, object] = dict(
        player_id=1, name="Test Player", position="OF", team="LAD",
        lineup_slot="OF", eligible_slots=["OF", "BE"],
        total_points=100.0, avg_points=2.0, injured=False,
    )
    defaults.update(kwargs)
    return PlayerResponse(**defaults)  # type: ignore[arg-type]


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

def test_health(client: TestClient) -> None:
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


# ---------------------------------------------------------------------------
# Roster
# ---------------------------------------------------------------------------

def test_get_roster(client: TestClient) -> None:
    roster = RosterResponse(team_name="My Team", players=[_player_response()])
    with patch("app.routers.roster.get_roster", new=AsyncMock(return_value=roster)):
        r = client.get("/api/roster")
    assert r.status_code == 200
    data = r.json()
    assert data["team_name"] == "My Team"
    assert len(data["players"]) == 1


def test_get_suggested_lineup(client: TestClient) -> None:
    resp = SuggestedLineupResponse(suggestions=[], notes=["Optimized"], projected_score=42.0)
    with patch("app.routers.roster.get_suggested_lineup", new=AsyncMock(return_value=resp)):
        r = client.get("/api/roster/suggested-lineup")
    assert r.status_code == 200
    assert r.json()["projected_score"] == 42.0


def test_refresh_roster(client: TestClient) -> None:
    with patch("app.routers.roster.refresh_league", new=AsyncMock(return_value=None)):
        r = client.post("/api/roster/refresh")
    assert r.status_code == 200
    assert r.json()["status"] == "refreshed"


# ---------------------------------------------------------------------------
# Players
# ---------------------------------------------------------------------------

def test_player_trends(client: TestClient) -> None:
    from app.models.trends import DataPoint, PlayerTrendsResponse
    resp = PlayerTrendsResponse(player_id=1, name="Test", days=14, data=[
        DataPoint(date="2025-05-01", points=5.0),
    ])
    with patch("app.routers.players.get_player_trends", new=AsyncMock(return_value=resp)):
        r = client.get("/api/players/1/trends?days=14")
    assert r.status_code == 200
    assert r.json()["player_id"] == 1


def test_player_season(client: TestClient) -> None:
    from app.models.trends import DataPoint, PlayerTrendsResponse
    resp = PlayerTrendsResponse(player_id=2, name="Test", days=63, data=[])
    with patch("app.routers.players.get_player_season", new=AsyncMock(return_value=resp)):
        r = client.get("/api/players/2/season")
    assert r.status_code == 200
    assert r.json()["days"] == 63


# ---------------------------------------------------------------------------
# Pitchers
# ---------------------------------------------------------------------------

def test_pitcher_schedule(client: TestClient) -> None:
    resp = PitcherScheduleResponse(days=7, starts=[])
    with patch("app.routers.pitchers.get_pitcher_schedule", new=AsyncMock(return_value=resp)):
        r = client.get("/api/pitchers/schedule?days=7")
    assert r.status_code == 200
    assert r.json()["days"] == 7


def test_pitcher_schedule_days_clamped(client: TestClient) -> None:
    resp = PitcherScheduleResponse(days=14, starts=[])
    with patch("app.routers.pitchers.get_pitcher_schedule", new=AsyncMock(return_value=resp)):
        r = client.get("/api/pitchers/schedule?days=99")
    # FastAPI returns 422 for values outside ge/le constraints
    assert r.status_code == 422


# ---------------------------------------------------------------------------
# Matchup
# ---------------------------------------------------------------------------

def _matchup_response() -> MatchupResponse:
    team = MatchupTeam(team_name="A", score=100.0, projected_score=110.0, players=[])
    opp  = MatchupTeam(team_name="B", score=90.0,  projected_score=95.0,  players=[])
    return MatchupResponse(matchup_period=9, my_team=team, opponent=opp, win_probability=0.55)


def test_current_matchup(client: TestClient) -> None:
    with patch("app.routers.matchup.get_current_matchup", new=AsyncMock(return_value=_matchup_response())):
        r = client.get("/api/matchup/current")
    assert r.status_code == 200
    assert r.json()["matchup_period"] == 9


def test_current_matchup_not_found(client: TestClient) -> None:
    with patch("app.routers.matchup.get_current_matchup", new=AsyncMock(side_effect=ValueError("No matchup"))):
        r = client.get("/api/matchup/current")
    assert r.status_code == 404


# ---------------------------------------------------------------------------
# Standings
# ---------------------------------------------------------------------------

def test_get_standings(client: TestClient) -> None:
    resp = StandingsResponse(teams=[
        TeamStanding(rank=1, team_name="Leaders", wins=8, losses=1, ties=0, points_for=500.0, is_my_team=True),
    ])
    with patch("app.routers.standings.get_standings", new=AsyncMock(return_value=resp)):
        r = client.get("/api/standings")
    assert r.status_code == 200
    assert r.json()["teams"][0]["rank"] == 1


# ---------------------------------------------------------------------------
# Waivers
# ---------------------------------------------------------------------------

def test_waiver_recommendations(client: TestClient) -> None:
    resp = WaiverResponse(groups=[])
    with patch("app.routers.waiver.get_waiver_recommendations", new=AsyncMock(return_value=resp)):
        r = client.get("/api/waiver/recommendations")
    assert r.status_code == 200
    assert r.json()["groups"] == []


# ---------------------------------------------------------------------------
# Activity
# ---------------------------------------------------------------------------

def test_recent_activity(client: TestClient) -> None:
    resp = RecentActivityResponse(transactions=[
        TransactionItem(
            date="2025-05-26T12:00:00+00:00",
            team_name="Some Team",
            action="FA ADDED",
            player_name="Mike Trout",
            position="OF",
            avg_points=3.5,
            war=2.1,
            injury_status=None,
        )
    ])
    with patch("app.routers.activity.get_recent_activity", new=AsyncMock(return_value=resp)):
        r = client.get("/api/activity/recent")
    assert r.status_code == 200
    txns = r.json()["transactions"]
    assert len(txns) == 1
    assert txns[0]["player_name"] == "Mike Trout"
    assert txns[0]["position"] == "OF"
