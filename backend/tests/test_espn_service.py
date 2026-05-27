"""Tests for pure functions in espn_service (no ESPN API calls)."""
from unittest.mock import MagicMock, patch

import pytest

from app.services.espn_service import _find_my_team, _normalize, _player_to_response
from tests.conftest import make_player, make_sp, make_team


def test_normalize_strips_accents() -> None:
    assert _normalize("José Ramírez") == "jose ramirez"


def test_normalize_lowercases() -> None:
    assert _normalize("AARON JUDGE") == "aaron judge"


def test_normalize_strips_whitespace() -> None:
    assert _normalize("  Shohei Ohtani  ") == "shohei ohtani"


def test_normalize_ascii_passthrough() -> None:
    assert _normalize("Mike Trout") == "mike trout"


class TestFindMyTeam:
    def test_matches_by_swid(self) -> None:
        my_team = make_team(team_id=2, owners=[{"id": "MY-SWID"}])
        other = make_team(team_id=1, owners=[{"id": "OTHER"}])
        league = MagicMock()
        league.teams = [other, my_team]

        with patch("app.services.espn_service.settings") as mock_settings:
            mock_settings.swid = "{MY-SWID}"
            result = _find_my_team(league)

        assert result.team_id == 2

    def test_falls_back_to_first_team_when_no_match(self) -> None:
        league = MagicMock()
        league.teams = [make_team(team_id=99), make_team(team_id=100)]

        with patch("app.services.espn_service.settings") as mock_settings:
            mock_settings.swid = "{NO-MATCH}"
            result = _find_my_team(league)

        assert result.team_id == 99

    def test_swid_with_braces_stripped(self) -> None:
        my_team = make_team(owners=[{"id": "CLEAN-SWID"}])
        league = MagicMock()
        league.teams = [my_team]

        with patch("app.services.espn_service.settings") as mock_settings:
            mock_settings.swid = "{CLEAN-SWID}"
            result = _find_my_team(league)

        assert result is my_team


class TestPlayerToResponse:
    def test_basic_conversion(self) -> None:
        p = make_player(player_id=42, name="Mike Trout", total_points=200.0, games_played=80)
        resp = _player_to_response(p, current_scoring_period=80)
        assert resp.player_id == 42
        assert resp.name == "Mike Trout"
        assert resp.total_points == 200.0
        assert resp.avg_points == pytest.approx(2.5)

    def test_injured_player(self) -> None:
        p = make_player(injury_status="IL10")
        resp = _player_to_response(p)
        assert resp.injured is True
        assert resp.injury_status == "IL10"

    def test_active_player_not_injured(self) -> None:
        p = make_player(injury_status="ACTIVE")
        resp = _player_to_response(p)
        assert resp.injured is False
        assert resp.injury_status is None

    def test_war_from_map(self) -> None:
        p = make_player(name="Aaron Judge")
        war_map = {"aaron judge": 5.2}
        resp = _player_to_response(p, war_map=war_map)
        assert resp.war == pytest.approx(5.2)

    def test_war_none_when_not_in_map(self) -> None:
        p = make_player(name="Unknown Player")
        resp = _player_to_response(p, war_map={"someone else": 1.0})
        assert resp.war is None

    def test_pitcher_uses_games_started(self) -> None:
        p = make_sp(total_points=120.0, games_started=15)
        resp = _player_to_response(p, current_scoring_period=63)
        assert resp.avg_points == pytest.approx(8.0)

    def test_avg_falls_back_to_scoring_period(self) -> None:
        p = make_player(total_points=50.0, games_played=0)
        resp = _player_to_response(p, current_scoring_period=25)
        # games=0 → uses scoring_period=25 as denominator
        assert resp.avg_points == pytest.approx(2.0)
