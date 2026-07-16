from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class StockHolding(BaseModel):
    symbol: str
    weight: float


class Fund(BaseModel):
    id: str
    name: str
    amc: str
    category: str
    expenseRatio: float
    asOfDate: str
    note: Optional[str] = None
    holdings: List[StockHolding]


class Stock(BaseModel):
    symbol: str
    yfSymbol: str
    name: str
    sector: str


class FundSelection(BaseModel):
    fundId: str
    allocationPercent: float = Field(gt=0, le=100)


class StockSelection(BaseModel):
    symbol: str
    allocationPercent: float = Field(gt=0, le=100)


class PortfolioRequest(BaseModel):
    totalAmount: Optional[float] = None
    funds: List[FundSelection] = []
    stocks: List[StockSelection] = []


class ExposureRow(BaseModel):
    symbol: str
    name: str
    sector: str
    sources: Dict[str, float]
    totalWeight: float
    currentPrice: Optional[float] = None
    currentValue: Optional[float] = None


class SectorAllocation(BaseModel):
    sector: str
    weight: float


class VennSet(BaseModel):
    id: str
    label: str
    kind: str
    stocks: List[str]
    allocationPercent: float


class VennRegion(BaseModel):
    sets: List[str]
    stocks: List[str]
    count: int
    weight: float


class OverlapSummary(BaseModel):
    totalHoldings: int
    overlappingHoldings: int
    overlapPercent: float
    diversificationScore: float
    herfindahlIndex: float
    sourcesAnalyzed: int


class AnalyzeResponse(BaseModel):
    exposures: List[ExposureRow]
    sectorAllocation: List[SectorAllocation]
    vennSets: List[VennSet]
    vennRegions: List[VennRegion]
    summary: OverlapSummary
    generatedAt: str


class InsightsRequest(BaseModel):
    analysis: AnalyzeResponse
    funds: List[FundSelection] = []
    stocks: List[StockSelection] = []


class InsightsResponse(BaseModel):
    insight: str
    model: Optional[str] = None
    isFallback: bool = False
