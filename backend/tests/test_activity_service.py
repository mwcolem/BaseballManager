"""Tests for activity_service pure functions."""
import pytest

from app.services.activity_service import _avg_points, _build_player_lookup
from tests.conftest import make_league, make_player, make_sp, make_team


class TestAvgPoints:
    def test_hitter_uses_gp(self) -> None:
        p = make_player(total_points=100.0, games_played=50)
        assert _avg_points(p, scoring_period=63) == pytest.approx(2.0)

    def test_pitcher_uses_gs(self) -> None:
        p = make_sp(total_points=80.0, games_started=10)
        assert _avg_points(p, scoring_period=63) == pytest.approx(8.0)

    def test_falls_back_to_scoring_period_when_games_zero(self) -> None:
        p = make_player(total_points=63.0, games_played=0)
        assert _avg_points(p, scoring_period=63) == pytest.approx(1.0)

    def test_zero_points(self) -> None:
        p = make_player(total_points=0.0, games_played=10)
        assert _avg_points(p, scoring_period=10) == 0.0


class TestBuildPlayerLookup:
    def test_maps_normalized_name_to_player(self) -> None:
        p = make_player(name="Manny Machado")
        league = make_league(teams=[make_team(roster=[p])])
        lookup = _build_player_lookup(league)
        assert "manny machado" in lookup
        assert lookup["manny machado"] is p

    def test_multiple_teams(self) -> None:
        p1 = make_player(player_id=1, name="Player One")
        p2 = make_player(player_id=2, name="Player Two")
        t1 = make_team(team_id=1, roster=[p1])
        t2 = make_team(team_id=2, roster=[p2])
        league = make_league(teams=[t1, t2])
        lookup = _build_player_lookup(league)
        assert "player one" in lookup
        assert "player two" in lookup

    def test_empty_roster(self) -> None:
        league = make_league(teams=[make_team(roster=[])])
        lookup = _build_player_lookup(league)
        assert lookup == {}

    def test_accent_normalized(self) -> None:
        p = make_player(name="José Ramírez")
        league = make_league(teams=[make_team(roster=[p])])
        lookup = _build_player_lookup(league)
        assert "jose ramirez" in lookup
