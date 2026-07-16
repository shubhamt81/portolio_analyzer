// Client-side rule-based diversification insight, used when no backend/LLM is
// configured (e.g. on GitHub Pages). When VITE_API_BASE points at the backend,
// the app instead calls the Claude-powered /api/insights endpoint (see api.ts).
import type { AnalyzeResponse } from "./types";

export function buildLocalInsight(a: AnalyzeResponse): string {
  const s = a.summary;
  const top = a.exposures[0];
  const overlaps = a.exposures.filter((e) => Object.keys(e.sources).length > 1);
  const topSectors = a.sectorAllocation.slice(0, 3);

  const concentration =
    s.diversificationScore >= 75
      ? "reasonably well spread"
      : s.diversificationScore >= 55
      ? "moderately concentrated"
      : "heavily concentrated";

  const lines: string[] = [];

  lines.push(
    `Your portfolio scores ${s.diversificationScore}/100 on diversification and looks ${concentration}. ` +
      `Of ${s.totalHoldings} unique underlying stocks, ${s.overlappingHoldings} are held through more than one source — ` +
      `that duplicated exposure accounts for ${s.overlapPercent}% of everything analyzed across your ${s.sourcesAnalyzed} selected holdings.`
  );

  if (top) {
    lines.push(
      `Your single largest underlying position is ${top.name} (${top.symbol}) at ${top.totalWeight}% of the portfolio` +
        (Object.keys(top.sources).length > 1
          ? `, reached through ${Object.keys(top.sources).length} different sources at once — a classic case of paying multiple fund expense ratios for the same underlying bet.`
          : ".")
    );
  }

  if (overlaps.length) {
    const names = overlaps
      .slice(0, 4)
      .map((e) => `${e.symbol} (${e.totalWeight}%)`)
      .join(", ");
    lines.push(
      `The overlaps most worth your attention: ${names}. When several funds share the same top holdings, they tend to move together, ` +
        `so you get less real diversification than the number of funds suggests.`
    );
  }

  if (topSectors.length) {
    const sect = topSectors
      .map((x) => `${x.sector} (${x.weight.toFixed(1)}%)`)
      .join(", ");
    lines.push(
      `By sector, your largest tilts are ${sect}. If one sector dominates, consider whether that concentration is intentional.`
    );
  }

  lines.push(
    s.diversificationScore >= 75
      ? `To improve further, watch for funds with near-identical mandates (e.g. two large-cap funds) that add cost without adding breadth.`
      : `To improve, consider trimming holdings that heavily overlap and adding exposure that is genuinely different — across market caps, sectors, or geographies — rather than more funds that hold the same large-cap names.`
  );

  lines.push(
    `This is educational analysis based on your allocations and the funds' latest disclosed holdings, not personalized financial advice. ` +
      `For live-market, AI-written commentary, connect the backend (set VITE_API_BASE) with an Anthropic API key.`
  );

  return lines.join("\n\n");
}
