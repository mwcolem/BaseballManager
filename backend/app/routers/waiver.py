from fastapi import APIRouter

from app.cache import cache
from app.models.waiver import WaiverResponse
from app.services.waiver_service import get_waiver_recommendations

router = APIRouter(prefix="/api/waiver", tags=["waiver"])


@router.get("/recommendations", response_model=WaiverResponse)
async def waiver_recommendations() -> WaiverResponse:
    return await get_waiver_recommendations()


@router.post("/refresh")
async def refresh_waiver() -> WaiverResponse:
    cache.invalidate("waiver_recommendations")
    return await get_waiver_recommendations()
