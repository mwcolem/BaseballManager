from pydantic import BaseModel


class DataPoint(BaseModel):
    date: str
    points: float
    projected: float | None = None


class PlayerTrendsResponse(BaseModel):
    player_id: int
    name: str
    days: int
    data: list[DataPoint]
