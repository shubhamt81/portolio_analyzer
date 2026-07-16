import os
from typing import List, Optional, Tuple

from ..models import AnalyzeResponse, FundSelection, StockSelection

FALLBACK_MODEL_NAME = None


def _build_prompt(
    analysis: AnalyzeResponse,
    funds: List[FundSelection],
    stocks: List[StockSelection],
) -> str:
    top_exposures = analysis.exposures[:10]
    exposure_lines = "\n".join(
        f"- {e.symbol} ({e.name}, {e.sector}): {e.totalWeight}% of portfolio, "
        f"held via {', '.join(e.sources.keys())}"
        for e in top_exposures
    )
    sector_lines = "\n".join(
        f"- {s.sector}: {s.weight}%" for s in analysis.sectorAllocation[:8]
    )

    return f"""You are a portfolio analyst helping a retail investor in India understand
diversification quality across their mutual fund and direct equity holdings.

Portfolio summary:
- Total unique underlying holdings analyzed: {analysis.summary.totalHoldings}
- Holdings overlapping across 2+ sources: {analysis.summary.overlappingHoldings}
- Overlap percentage (share of exposure duplicated across sources): {analysis.summary.overlapPercent}%
- Diversification score (0-100, higher = better spread): {analysis.summary.diversificationScore}
- Herfindahl-Hirschman concentration index: {analysis.summary.herfindahlIndex}
- Number of funds/direct-equity sources analyzed: {analysis.summary.sourcesAnalyzed}

Top overlapping / largest underlying stock exposures:
{exposure_lines or "None"}

Sector allocation:
{sector_lines or "None"}

Write a concise, plain-English insight (180-260 words) covering:
1. How concentrated or diversified this portfolio actually is, referencing the specific
   numbers above.
2. Which specific overlaps are most worth the investor's attention and why (e.g. paying
   multiple expense ratios for the same underlying stock exposure).
3. One or two concrete, actionable suggestions to improve diversification, grounded in
   general historical principles of portfolio construction (e.g. correlation across market
   caps/sectors, avoiding false diversification from similarly-mandated funds).
4. A brief, appropriately hedged closing note that this is educational analysis, not
   personalized financial advice.

Use a confident, direct tone. Do not use markdown headers or bullet lists in the response —
write it as flowing paragraphs."""


async def generate_insights(
    analysis: AnalyzeResponse,
    funds: List[FundSelection],
    stocks: List[StockSelection],
) -> Tuple[str, Optional[str], bool]:
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    model = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-5")

    if not api_key:
        return (
            "LLM insights are not available yet — set ANTHROPIC_API_KEY in your "
            "backend/.env file to enable AI-generated commentary on this portfolio's "
            f"diversification. In the meantime: this portfolio shows a diversification "
            f"score of {analysis.summary.diversificationScore}/100 with "
            f"{analysis.summary.overlappingHoldings} of {analysis.summary.totalHoldings} "
            f"underlying holdings overlapping across sources, representing "
            f"{analysis.summary.overlapPercent}% of total analyzed exposure.",
            None,
            True,
        )

    try:
        import anthropic

        client = anthropic.AsyncAnthropic(api_key=api_key)
        prompt = _build_prompt(analysis, funds, stocks)
        message = await client.messages.create(
            model=model,
            max_tokens=600,
            messages=[{"role": "user", "content": prompt}],
        )
        text = "".join(
            block.text for block in message.content if block.type == "text"
        )
        return text.strip(), model, False
    except Exception as exc:  # noqa: BLE001
        return (
            f"Could not reach the LLM insights service right now ({exc.__class__.__name__}). "
            f"Fallback summary: diversification score {analysis.summary.diversificationScore}/100, "
            f"{analysis.summary.overlapPercent}% of exposure overlapping across "
            f"{analysis.summary.sourcesAnalyzed} sources.",
            None,
            True,
        )
