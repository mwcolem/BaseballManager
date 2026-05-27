"""Tests for lineup_service.get_suggested_lineup."""
from unittest.mock import AsyncMock, patch

import pytest

from app.models.lineup import SuggestedLineupResponse
from app.models.player import PlayerResponse, RosterResponse
from app.models.schedule import PitcherScheduleResponse, PitcherStart
from app.services.lineup_service import get_suggested_lineup


def _player(
    player_id: int,
    name: str,
    team: str,
    lineup_slot: str,
    eligible_slots: list[str],
    avg_points: float,
) -> PlayerResponse:
    return PlayerResponse(
        player_id=player_id,
        name=name,
        position="OF",
        team=team,
        lineup_slot=lineup_slot,
        eligible_slots=eligible_slots,
        total_points=avg_points * 50,
        avg_points=avg_points,
        injured=False,
    )


@pytest.fixture()
def roster_active_bench() -> RosterResponse:
    return RosterResponse(
        team_name="Test Team",
        players=[
            _player(1, "Active OF",  "NYY", "OF", ["OF", "UTIL", "BE"], avg_points=2.0),
            _player(2, "Bench OF",   "LAD", "BE", ["OF", "UTIL", "BE"], avg_points=3.0),
        ],
    )


@pytest.fixture()
def pitcher_schedule_empty() -> PitcherScheduleResponse:
    return PitcherScheduleResponse(days=7, starts=[])


@pytest.fixture()
def game_counts_nyy_low() -> dict[str, int]:
    return {"NYY": 3, "LAD": 6}


class TestGetSuggestedLineup:
    async def test_suggests_bench_over_active_when_more_games(
        self,
        roster_active_bench: RosterResponse,
        pitcher_schedule_empty: PitcherScheduleResponse,
        game_counts_nyy_low: dict[str, int],
    ) -> None:
        with patch("app.services.lineup_service.get_roster", new=AsyncMock(return_value=roster_active_bench)), \
             patch("app.services.lineup_service.get_pitcher_schedule", new=AsyncMock(return_value=pitcher_schedule_empty)), \
             patch("app.services.lineup_service.get_team_game_counts", new=AsyncMock(return_value=game_counts_nyy_low)), \
             patch("app.services.lineup_service.cache") as mock_cache:
            mock_cache.get.return_value = None
            result = await get_suggested_lineup()

        assert isinstance(result, SuggestedLineupResponse)
        assert len(result.suggestions) == 1
        assert result.suggestions[0].player_name == "Bench OF"
        assert result.suggestions[0].suggested_slot == "OF"

    async def test_no_suggestions_when_active_has_more_games(
        self,
        pitcher_schedule_empty: PitcherScheduleResponse,
    ) -> None:
        roster = RosterResponse(
            team_name="Test",
            players=[
                _player(1, "Active", "LAD", "OF", ["OF", "BE"], avg_points=2.0),
                _player(2, "Bench",  "NYY", "BE", ["OF", "BE"], avg_points=3.0),
            ],
        )
        game_counts = {"LAD": 6, "NYY": 2}

        with patch("app.services.lineup_service.get_roster", new=AsyncMock(return_value=roster)), \
             patch("app.services.lineup_service.get_pitcher_schedule", new=AsyncMock(return_value=pitcher_schedule_empty)), \
             patch("app.services.lineup_service.get_team_game_counts", new=AsyncMock(return_value=game_counts)), \
             patch("app.services.lineup_service.cache") as mock_cache:
            mock_cache.get.return_value = None
            result = await get_suggested_lineup()

        assert result.suggestions == []

    async def test_projected_score_nonzero(
        self,
        roster_active_bench: RosterResponse,
        pitcher_schedule_empty: PitcherScheduleResponse,
        game_counts_nyy_low: dict[str, int],
    ) -> None:
        with patch("app.services.lineup_service.get_roster", new=AsyncMock(return_value=roster_active_bench)), \
             patch("app.services.lineup_service.get_pitcher_schedule", new=AsyncMock(return_value=pitcher_schedule_empty)), \
             patch("app.services.lineup_service.get_team_game_counts", new=AsyncMock(return_value=game_counts_nyy_low)), \
             patch("app.services.lineup_service.cache") as mock_cache:
            mock_cache.get.return_value = None
            result = await get_suggested_lineup()

        # Active OF at NYY has 3 games, avg 2.0 → 6.0 projected
        assert result.projected_score == pytest.approx(6.0)

    async def test_sp_suggestion_uses_starts(
        self,
    ) -> None:
        roster = RosterResponse(
            team_name="Test",
            players=[
                PlayerResponse(
                    player_id=1, name="Active SP", position="SP", team="NYY",
                    lineup_slot="SP", eligible_slots=["SP", "P", "BE"],
                    total_points=50.0, avg_points=10.0, injured=False,
                ),
                PlayerResponse(
                    player_id=2, name="Bench SP", position="SP", team="LAD",
                    lineup_slot="BE", eligible_slots=["SP", "P", "BE"],
                    total_points=50.0, avg_points=10.0, injured=False,
                ),
            ],
        )
        schedule = PitcherScheduleResponse(days=7, starts=[
            PitcherStart(pitcher_name="Active SP", player_id=1, mlb_team="NYY",
                         date="2025-05-01", opponent="LAD", home_away="home", confirmed=True),
            PitcherStart(pitcher_name="Bench SP", player_id=2, mlb_team="LAD",
                         date="2025-05-01", opponent="NYY", home_away="away", confirmed=True),
            PitcherStart(pitcher_name="Bench SP", player_id=2, mlb_team="LAD",
                         date="2025-05-03", opponent="SF", home_away="away", confirmed=True),
        ])

        with patch("app.services.lineup_service.get_roster", new=AsyncMock(return_value=roster)), \
             patch("app.services.lineup_service.get_pitcher_schedule", new=AsyncMock(return_value=schedule)), \
             patch("app.services.lineup_service.get_team_game_counts", new=AsyncMock(return_value={})), \
             patch("app.services.lineup_service.cache") as mock_cache:
            mock_cache.get.return_value = None
            result = await get_suggested_lineup()

        # Bench SP has 2 starts vs Active SP's 1 → should be suggested
        assert len(result.suggestions) == 1
        assert result.suggestions[0].player_name == "Bench SP"

    async def test_bench_player_not_eligible_for_slot_not_suggested(self) -> None:
        roster = RosterResponse(
            team_name="Test",
            players=[
                _player(1, "Active 1B", "NYY", "1B", ["1B", "BE"], avg_points=2.0),
                _player(2, "Bench OF",  "LAD", "BE", ["OF", "BE"],  avg_points=5.0),
            ],
        )

        with patch("app.services.lineup_service.get_roster", new=AsyncMock(return_value=roster)), \
             patch("app.services.lineup_service.get_pitcher_schedule", new=AsyncMock(return_value=PitcherScheduleResponse(days=7, starts=[]))), \
             patch("app.services.lineup_service.get_team_game_counts", new=AsyncMock(return_value={"NYY": 3, "LAD": 6})), \
             patch("app.services.lineup_service.cache") as mock_cache:
            mock_cache.get.return_value = None
            result = await get_suggested_lineup()

        # Bench OF isn't eligible for 1B slot → no suggestion
        assert result.suggestions == []
