from pydantic import BaseModel


class MatchupPlayer(BaseModel):
    player_id: int
    name: str
    position: str
    lineup_slot: str
    points: float
    projected_points: float


class MatchupTeam(BaseModel):
    team_name: str
    score: float
    projected_score: float
    players: list[MatchupPlayer]


class MatchupResponse(BaseModel):
    matchup_period: int
    my_team: MatchupTeam
    opponent: MatchupTeam
    win_probability: float
