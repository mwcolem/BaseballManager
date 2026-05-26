from pydantic import BaseModel


class FreeAgent(BaseModel):
    player_id: int
    name: str
    position: str
    team: str
    eligible_slots: list[str]
    total_points: float
    avg_points: float
    percent_owned: float


class WaiverRecommendation(BaseModel):
    add: FreeAgent
    drop_name: str
    drop_player_id: int
    drop_avg_points: float
    points_delta: float


class PositionGroup(BaseModel):
    position: str
    recommendations: list[WaiverRecommendation]


class WaiverResponse(BaseModel):
    groups: list[PositionGroup]
