"""Tests for scoring_service pure functions."""
from unittest.mock import MagicMock, patch

import pytest

from app.services.scoring_service import _player_name_from_roster, _points_for_period
from tests.conftest import make_league, make_player, make_team


class TestPlayerNameFromRoster:
    def test_finds_player_on_first_team(self) -> None:
        p = make_player(player_id=1, name="Aaron Judge")
        league = make_league(teams=[make_team(roster=[p])])
        assert _player_name_from_roster(league, 1) == "Aaron Judge"

    def test_finds_player_on_second_team(self) -> None:
        p = make_player(player_id=99, name="Shohei Ohtani")
        league = make_league(teams=[make_team(roster=[]), make_team(team_id=2, roster=[p])])
        assert _player_name_from_roster(league, 99) == "Shohei Ohtani"

    def test_returns_none_when_not_found(self) -> None:
        league = make_league(teams=[make_team(roster=[])])
        assert _player_name_from_roster(league, 999) is None

    def test_returns_none_on_empty_league(self) -> None:
        league = make_league(teams=[])
        assert _player_name_from_roster(league, 1) is None


class TestPointsForPeriod:
    def _make_box_player(self, player_id: int, points: float) -> MagicMock:
        bp = MagicMock()
        bp.playerId = player_id
        bp.points = points
        return bp

    def _make_box(self, home: list[MagicMock], away: list[MagicMock]) -> MagicMock:
        box = MagicMock()
        box.home_lineup = home
        box.away_lineup = away
        return box

    def test_finds_points_in_home_lineup(self) -> None:
        bp = self._make_box_player(player_id=5, points=12.5)
        box = self._make_box(home=[bp], away=[])
        league = MagicMock()
        league.box_scores.return_value = [box]
        result = _points_for_period(league, player_id=5, scoring_period=10, matchup_period=2)
        assert result == pytest.approx(12.5)

    def test_finds_points_in_away_lineup(self) -> None:
        bp = self._make_box_player(player_id=7, points=3.0)
        box = self._make_box(home=[], away=[bp])
        league = MagicMock()
        league.box_scores.return_value = [box]
        result = _points_for_period(league, player_id=7, scoring_period=5, matchup_period=1)
        assert result == pytest.approx(3.0)

    def test_returns_zero_when_player_not_found(self) -> None:
        box = self._make_box(home=[], away=[])
        league = MagicMock()
        league.box_scores.return_value = [box]
        result = _points_for_period(league, player_id=99, scoring_period=1, matchup_period=1)
        assert result == 0.0

    def test_returns_zero_on_exception(self) -> None:
        league = MagicMock()
        league.box_scores.side_effect = Exception("ESPN API down")
        result = _points_for_period(league, player_id=1, scoring_period=1, matchup_period=1)
        assert result == 0.0

    def test_uses_current_matchup_period_when_none_provided(self) -> None:
        bp = self._make_box_player(player_id=1, points=7.0)
        box = self._make_box(home=[bp], away=[])
        league = MagicMock()
        league.currentMatchupPeriod = 9
        league.box_scores.return_value = [box]
        _points_for_period(league, player_id=1, scoring_period=63)
        league.box_scores.assert_called_once_with(matchup_period=9, scoring_period=63)

    def test_uses_explicit_matchup_period(self) -> None:
        league = MagicMock()
        league.box_scores.return_value = []
        _points_for_period(league, player_id=1, scoring_period=7, matchup_period=2)
        league.box_scores.assert_called_once_with(matchup_period=2, scoring_period=7)
