from pydantic import BaseModel


class PlayerResponse(BaseModel):
    player_id: int
    name: str
    position: str
    team: str
    lineup_slot: str
    eligible_slots: list[str]
    total_points: float
    avg_points: float
    injured: bool
    injury_status: str | None = None
    war: float | None = None


class RosterResponse(BaseModel):
    team_name: str
    players: list[PlayerResponse]
