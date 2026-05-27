import unicodedata
import httpx
from datetime import date, timedelta
from typing import cast

from app.cache import cache
from app.models.schedule import PitcherScheduleResponse, PitcherStart
from app.services.espn_service import get_roster

MLB_SCHEDULE_URL = "https://statsapi.mlb.com/api/v1/schedule"

# ESPN team abbreviation → MLB Stats API team ID
ESPN_TO_MLB_ID: dict[str, int] = {
    "LAA": 108, "HOU": 117, "OAK": 133, "TOR": 141,
    "ATL": 144, "MIL": 158, "STL": 138, "CHC": 112,
    "ARI": 109, "LAD": 119, "SF": 137, "CLE": 114,
    "SEA": 136, "MIA": 146, "NYM": 121, "WSH": 120,
    "BAL": 110, "SD": 135, "PHI": 143, "PIT": 134,
    "TEX": 140, "TB": 139, "BOS": 111, "CIN": 113,
    "COL": 115, "KC": 118, "DET": 116, "MIN": 142,
    "CWS": 145, "NYY": 147,
}

# Reverse: MLB team ID → ESPN/short abbreviation (used for opponent display)
MLB_ID_TO_ABBR: dict[int, str] = {v: k for k, v in ESPN_TO_MLB_ID.items()}


def _normalize(name: str) -> str:
    """Strip accents and lowercase for cross-source name matching."""
    return unicodedata.normalize('NFD', name).encode('ascii', 'ignore').decode('ascii').lower().strip()


async def get_pitcher_schedule(days: int = 7) -> PitcherScheduleResponse:
    cache_key = f"pitcher_schedule:{days}"
    cached = cache.get(cache_key)
    if cached:
        return cast(PitcherScheduleResponse, cached)

    roster = await get_roster()

    # SP-eligible players on an active MLB team
    sp_players = [
        p for p in roster.players
        if "SP" in p.eligible_slots and p.team not in ("FA", "")
    ]

    if not sp_players:
        return PitcherScheduleResponse(days=days, starts=[])

    # Accent-normalized name → player for matching against MLB probable pitcher data
    name_lookup = {_normalize(p.name): p for p in sp_players}

    today = date.today()
    end = today + timedelta(days=days - 1)

    async with httpx.AsyncClient() as client:
        resp = await client.get(
            MLB_SCHEDULE_URL,
            params={
                "sportId": 1,
                "startDate": today.isoformat(),
                "endDate": end.isoformat(),
                "hydrate": "probablePitcher",
            },
            timeout=10.0,
        )
        resp.raise_for_status()

    mlb_data = resp.json()
    starts: list[PitcherStart] = []

    for date_entry in mlb_data.get("dates", []):
        game_date = date_entry["date"]
        for game in date_entry.get("games", []):
            teams = game.get("teams", {})
            for side, opp_side in [("home", "away"), ("away", "home")]:
                pitcher_info = teams.get(side, {}).get("probablePitcher")
                if not pitcher_info:
                    continue
                pitcher_name = pitcher_info.get("fullName", "")
                player = name_lookup.get(_normalize(pitcher_name))
                if not player:
                    continue
                opp_team = teams.get(opp_side, {}).get("team", {})
                opp_abbr = MLB_ID_TO_ABBR.get(opp_team.get("id")) or opp_team.get("name", "?")
                starts.append(PitcherStart(
                    pitcher_name=player.name,
                    player_id=player.player_id,
                    mlb_team=player.team,
                    date=game_date,
                    opponent=opp_abbr,
                    home_away="home" if side == "home" else "away",
                    confirmed=True,
                ))

    result = PitcherScheduleResponse(days=days, starts=starts)
    cache.set(cache_key, result, ttl=7200)  # 2 hours — probable pitchers update 1-2x daily
    return result


async def get_team_game_counts(days: int = 7) -> dict[str, int]:
    """Returns ESPN team abbreviation → number of games scheduled in the next N days."""
    cache_key = f"team_game_counts:{days}"
    cached = cache.get(cache_key)
    if cached:
        return cast(dict[str, int], cached)

    today = date.today()
    end = today + timedelta(days=days - 1)

    async with httpx.AsyncClient() as client:
        resp = await client.get(
            MLB_SCHEDULE_URL,
            params={"sportId": 1, "startDate": today.isoformat(), "endDate": end.isoformat()},
            timeout=10.0,
        )
        resp.raise_for_status()

    counts: dict[str, int] = {}
    for date_entry in resp.json().get("dates", []):
        for game in date_entry.get("games", []):
            for side in ("home", "away"):
                team_id = game["teams"][side]["team"]["id"]
                abbr = MLB_ID_TO_ABBR.get(team_id)
                if abbr:
                    counts[abbr] = counts.get(abbr, 0) + 1

    cache.set(cache_key, counts, ttl=3600)  # 1 hour
    return counts
