from fastapi import APIRouter, HTTPException

from ..models import AnalyzeResponse, PortfolioRequest
from ..services.overlap import analyze_portfolio

router = APIRouter()


@router.post("/portfolio/analyze", response_model=AnalyzeResponse)
async def analyze(request: PortfolioRequest):
    if not request.funds and not request.stocks:
        raise HTTPException(
            status_code=400,
            detail="Select at least one fund or stock to analyze.",
        )
    return await analyze_portfolio(request)
