from pydantic import BaseModel


class PitcherStart(BaseModel):
    pitcher_name: str
    player_id: int
    mlb_team: str
    date: str
    opponent: str | None = None
    home_away: str | None = None
    confirmed: bool = False


class PitcherScheduleResponse(BaseModel):
    days: int
    starts: list[PitcherStart]
