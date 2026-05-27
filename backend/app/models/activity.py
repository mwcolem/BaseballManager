from pydantic import BaseModel


class TransactionItem(BaseModel):
    date: str          # ISO timestamp
    team_name: str
    action: str        # "FA ADDED", "WAIVER ADDED", "DROPPED", "TRADED"
    player_name: str
    position: str | None = None
    avg_points: float | None = None
    war: float | None = None
    injury_status: str | None = None


class RecentActivityResponse(BaseModel):
    transactions: list[TransactionItem]
