"""Tests for standings_service._fetch_standings."""
from unittest.mock import MagicMock, patch

from app.services.standings_service import _fetch_standings
from tests.conftest import make_team


def _make_matchup(home_id: int, away_id: int, home_score: float, away_score: float) -> MagicMock:
    m = MagicMock()
    m.home_team = MagicMock()
    m.home_team.team_id = home_id
    m.away_team = MagicMock()
    m.away_team.team_id = away_id
    m.home_final_score = home_score
    m.away_final_score = away_score
    return m


class TestFetchStandings:
    def _make_league(self, teams: list[MagicMock]) -> MagicMock:
        lg = MagicMock()
        lg.teams = teams
        return lg

    def test_basic_standings(self) -> None:
        m1 = _make_matchup(home_id=1, away_id=2, home_score=50.0, away_score=30.0)
        t1 = make_team(team_id=1, standing=1, wins=5, losses=3, ties=0, schedule=[m1])
        t2 = make_team(team_id=2, standing=2, wins=3, losses=5, ties=0, schedule=[m1])
        league = self._make_league([t1, t2])

        with patch("app.services.standings_service.get_cached_league", return_value=league), \
             patch("app.services.standings_service._find_my_team", return_value=t1):
            result = _fetch_standings()

        assert len(result.teams) == 2
        assert result.teams[0].rank == 1
        assert result.teams[1].rank == 2

    def test_points_for_home_team(self) -> None:
        m = _make_matchup(home_id=1, away_id=2, home_score=75.5, away_score=40.0)
        t1 = make_team(team_id=1, standing=1, schedule=[m])
        t2 = make_team(team_id=2, standing=2, schedule=[m])
        league = self._make_league([t1, t2])

        with patch("app.services.standings_service.get_cached_league", return_value=league), \
             patch("app.services.standings_service._find_my_team", return_value=t1):
            result = _fetch_standings()

        team1 = next(t for t in result.teams if t.rank == 1)
        assert team1.points_for == 75.5

    def test_points_for_away_team(self) -> None:
        m = _make_matchup(home_id=1, away_id=2, home_score=75.5, away_score=40.0)
        t1 = make_team(team_id=1, standing=1, schedule=[m])
        t2 = make_team(team_id=2, standing=2, schedule=[m])
        league = self._make_league([t1, t2])

        with patch("app.services.standings_service.get_cached_league", return_value=league), \
             patch("app.services.standings_service._find_my_team", return_value=t1):
            result = _fetch_standings()

        team2 = next(t for t in result.teams if t.rank == 2)
        assert team2.points_for == 40.0

    def test_is_my_team_flagged(self) -> None:
        t1 = make_team(team_id=1, standing=1, schedule=[])
        t2 = make_team(team_id=2, standing=2, schedule=[])
        league = self._make_league([t1, t2])

        with patch("app.services.standings_service.get_cached_league", return_value=league), \
             patch("app.services.standings_service._find_my_team", return_value=t1):
            result = _fetch_standings()

        assert result.teams[0].is_my_team is True
        assert result.teams[1].is_my_team is False

    def test_sorted_by_standing(self) -> None:
        t3 = make_team(team_id=3, standing=3, schedule=[])
        t1 = make_team(team_id=1, standing=1, schedule=[])
        t2 = make_team(team_id=2, standing=2, schedule=[])
        league = self._make_league([t3, t1, t2])

        with patch("app.services.standings_service.get_cached_league", return_value=league), \
             patch("app.services.standings_service._find_my_team", return_value=t1):
            result = _fetch_standings()

        assert [t.rank for t in result.teams] == [1, 2, 3]
