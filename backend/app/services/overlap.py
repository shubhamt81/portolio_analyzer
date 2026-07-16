from datetime import datetime, timezone
from itertools import combinations
from typing import Dict, List

from ..data_store import funds_by_id, stocks_by_symbol
from ..models import (
    AnalyzeResponse,
    ExposureRow,
    FundSelection,
    OverlapSummary,
    PortfolioRequest,
    SectorAllocation,
    StockSelection,
    VennRegion,
    VennSet,
)
from .prices import get_live_prices

MAX_VENN_SETS = 3


async def analyze_portfolio(request: PortfolioRequest) -> AnalyzeResponse:
    funds_map = funds_by_id()
    stocks_map = stocks_by_symbol()

    # symbol -> {source_id: contribution_percent_of_portfolio}
    contributions: Dict[str, Dict[str, float]] = {}
    venn_sets: List[VennSet] = []

    for sel in request.funds:
        fund = funds_map.get(sel.fundId)
        if fund is None:
            continue
        set_symbols: List[str] = []
        for holding in fund.holdings:
            contribution = sel.allocationPercent * holding.weight / 100.0
            contributions.setdefault(holding.symbol, {})[fund.id] = (
                contributions.get(holding.symbol, {}).get(fund.id, 0.0) + contribution
            )
            set_symbols.append(holding.symbol)
        venn_sets.append(
            VennSet(
                id=fund.id,
                label=fund.name,
                kind="fund",
                stocks=set_symbols,
                allocationPercent=sel.allocationPercent,
            )
        )

    direct_symbols: List[str] = []
    for sel in request.stocks:
        stock = stocks_map.get(sel.symbol)
        if stock is None:
            continue
        contributions.setdefault(sel.symbol, {})["direct"] = (
            contributions.get(sel.symbol, {}).get("direct", 0.0) + sel.allocationPercent
        )
        direct_symbols.append(sel.symbol)

    if direct_symbols:
        venn_sets.append(
            VennSet(
                id="direct",
                label="Direct Equity Holdings",
                kind="direct",
                stocks=direct_symbols,
                allocationPercent=sum(s.allocationPercent for s in request.stocks),
            )
        )

    # ---- exposures ----
    yf_symbols = [
        stocks_map[sym].yfSymbol for sym in contributions if sym in stocks_map
    ]
    live_prices = await get_live_prices(yf_symbols)

    exposures: List[ExposureRow] = []
    sector_totals: Dict[str, float] = {}

    for symbol, sources in contributions.items():
        stock = stocks_map.get(symbol)
        if stock is None:
            continue
        total_weight = round(sum(sources.values()), 4)
        price = live_prices.get(stock.yfSymbol)
        current_value = None
        if price is not None and request.totalAmount:
            current_value = round(request.totalAmount * total_weight / 100.0, 2)
        exposures.append(
            ExposureRow(
                symbol=symbol,
                name=stock.name,
                sector=stock.sector,
                sources={k: round(v, 4) for k, v in sources.items()},
                totalWeight=total_weight,
                currentPrice=price,
                currentValue=current_value,
            )
        )
        sector_totals[stock.sector] = sector_totals.get(stock.sector, 0.0) + total_weight

    exposures.sort(key=lambda e: e.totalWeight, reverse=True)

    sector_allocation = [
        SectorAllocation(sector=sector, weight=round(weight, 4))
        for sector, weight in sorted(sector_totals.items(), key=lambda kv: kv[1], reverse=True)
    ]

    # ---- venn regions (cap at MAX_VENN_SETS strongest sets by allocation) ----
    ranked_sets = sorted(venn_sets, key=lambda s: s.allocationPercent, reverse=True)
    venn_subset = ranked_sets[:MAX_VENN_SETS]
    set_symbol_map = {s.id: set(s.stocks) for s in venn_subset}

    venn_regions: List[VennRegion] = []
    set_ids = list(set_symbol_map.keys())
    for r in range(1, len(set_ids) + 1):
        for combo in combinations(set_ids, r):
            in_all = set.intersection(*(set_symbol_map[c] for c in combo))
            excluded = set.union(
                *[set_symbol_map[o] for o in set_ids if o not in combo]
            ) if len(combo) < len(set_ids) else set()
            region_symbols = in_all - excluded
            if not region_symbols:
                continue
            weight = sum(
                contributions.get(sym, {}).get(src, 0.0)
                for sym in region_symbols
                for src in combo
            )
            venn_regions.append(
                VennRegion(
                    sets=list(combo),
                    stocks=sorted(region_symbols),
                    count=len(region_symbols),
                    weight=round(weight, 4),
                )
            )

    # ---- summary metrics ----
    total_holdings = len(exposures)
    overlapping = [e for e in exposures if len(e.sources) > 1]
    overlapping_count = len(overlapping)
    total_weight_sum = sum(e.totalWeight for e in exposures) or 1e-9
    overlap_weight_sum = sum(e.totalWeight for e in overlapping)
    overlap_percent = round(overlap_weight_sum / total_weight_sum * 100, 2)

    hhi = sum((e.totalWeight / total_weight_sum) ** 2 for e in exposures)
    diversification_score = round(max(0.0, min(100.0, (1 - hhi) * 100)), 1)

    summary = OverlapSummary(
        totalHoldings=total_holdings,
        overlappingHoldings=overlapping_count,
        overlapPercent=overlap_percent,
        diversificationScore=diversification_score,
        herfindahlIndex=round(hhi, 4),
        sourcesAnalyzed=len(venn_sets),
    )

    return AnalyzeResponse(
        exposures=exposures,
        sectorAllocation=sector_allocation,
        vennSets=venn_subset,
        vennRegions=venn_regions,
        summary=summary,
        generatedAt=datetime.now(timezone.utc).isoformat(),
    )
