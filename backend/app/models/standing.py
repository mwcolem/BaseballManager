from pydantic import BaseModel


class TeamStanding(BaseModel):
    rank: int
    team_name: str
    wins: int
    losses: int
    ties: int
    points_for: float
    is_my_team: bool


class StandingsResponse(BaseModel):
    teams: list[TeamStanding]
