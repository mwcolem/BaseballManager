from pydantic import BaseModel


class LineupSuggestion(BaseModel):
    player_id: int
    player_name: str
    current_slot: str
    suggested_slot: str
    reason: str


class SuggestedLineupResponse(BaseModel):
    suggestions: list[LineupSuggestion]
    notes: list[str]
    projected_score: float = 0.0
