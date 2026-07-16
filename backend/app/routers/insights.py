from fastapi import APIRouter

from ..models import InsightsRequest, InsightsResponse
from ..services.insights import generate_insights

router = APIRouter()


@router.post("/insights", response_model=InsightsResponse)
async def insights(request: InsightsRequest):
    text, model, is_fallback = await generate_insights(
        request.analysis, request.funds, request.stocks
    )
    return InsightsResponse(insight=text, model=model, isFallback=is_fallback)
