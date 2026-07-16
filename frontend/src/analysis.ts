// Client-side port of the backend overlap engine (backend/app/services/overlap.py).
// Lets the app run fully in the browser (e.g. on GitHub Pages) with no backend.
// Live prices are omitted here (they require the Python/yfinance service); when a
// backend is configured via VITE_API_BASE the app uses it instead (see api.ts).
import fundsData from "./data/funds.json";
import stocksData from "./data/stocks.json";
import type {
  AnalyzeResponse,
  ExposureRow,
  Fund,
  FundSelection,
  SectorAllocation,
  Stock,
  StockSelection,
  VennRegion,
  VennSetData,
} from "./types";

const MAX_VENN_SETS = 3;

export const FUNDS = fundsData as Fund[];
export const STOCKS = stocksData as Stock[];

const fundsById = new Map(FUNDS.map((f) => [f.id, f]));
const stocksBySymbol = new Map(STOCKS.map((s) => [s.symbol, s]));

function combinations<T>(arr: T[], r: number): T[][] {
  if (r > arr.length) return [];
  if (r === arr.length) return [arr.slice()];
  if (r === 1) return arr.map((x) => [x]);
  const result: T[][] = [];
  arr.forEach((item, i) => {
    for (const combo of combinations(arr.slice(i + 1), r - 1)) {
      result.push([item, ...combo]);
    }
  });
  return result;
}

function round(n: number, dp = 4): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

export function analyzePortfolioLocal(
  funds: FundSelection[],
  stocks: StockSelection[]
): AnalyzeResponse {
  // symbol -> { sourceId: contribution as % of portfolio }
  const contributions = new Map<string, Record<string, number>>();
  const vennSets: VennSetData[] = [];

  for (const sel of funds) {
    const fund = fundsById.get(sel.fundId);
    if (!fund) continue;
    const setSymbols: string[] = [];
    for (const h of fund.holdings) {
      const contribution = (sel.allocationPercent * h.weight) / 100;
      const cur = contributions.get(h.symbol) ?? {};
      cur[fund.id] = (cur[fund.id] ?? 0) + contribution;
      contributions.set(h.symbol, cur);
      setSymbols.push(h.symbol);
    }
    vennSets.push({
      id: fund.id,
      label: fund.name,
      kind: "fund",
      stocks: setSymbols,
      allocationPercent: sel.allocationPercent,
    });
  }

  const directSymbols: string[] = [];
  for (const sel of stocks) {
    if (!stocksBySymbol.has(sel.symbol)) continue;
    const cur = contributions.get(sel.symbol) ?? {};
    cur["direct"] = (cur["direct"] ?? 0) + sel.allocationPercent;
    contributions.set(sel.symbol, cur);
    directSymbols.push(sel.symbol);
  }
  if (directSymbols.length) {
    vennSets.push({
      id: "direct",
      label: "Direct Equity Holdings",
      kind: "direct",
      stocks: directSymbols,
      allocationPercent: stocks.reduce((a, s) => a + s.allocationPercent, 0),
    });
  }

  // exposures + sector totals
  const exposures: ExposureRow[] = [];
  const sectorTotals = new Map<string, number>();

  for (const [symbol, sources] of contributions) {
    const stock = stocksBySymbol.get(symbol);
    if (!stock) continue;
    const totalWeight = round(
      Object.values(sources).reduce((a, b) => a + b, 0)
    );
    const roundedSources: Record<string, number> = {};
    for (const [k, v] of Object.entries(sources)) roundedSources[k] = round(v);
    exposures.push({
      symbol,
      name: stock.name,
      sector: stock.sector,
      sources: roundedSources,
      totalWeight,
      currentPrice: null,
      currentValue: null,
    });
    sectorTotals.set(
      stock.sector,
      (sectorTotals.get(stock.sector) ?? 0) + totalWeight
    );
  }

  exposures.sort((a, b) => b.totalWeight - a.totalWeight);

  const sectorAllocation: SectorAllocation[] = [...sectorTotals.entries()]
    .map(([sector, weight]) => ({ sector, weight: round(weight) }))
    .sort((a, b) => b.weight - a.weight);

  // venn regions (cap at MAX_VENN_SETS strongest sets)
  const ranked = [...vennSets].sort(
    (a, b) => b.allocationPercent - a.allocationPercent
  );
  const subset = ranked.slice(0, MAX_VENN_SETS);
  const setSymbolMap = new Map(subset.map((s) => [s.id, new Set(s.stocks)]));
  const setIds = [...setSymbolMap.keys()];

  const vennRegions: VennRegion[] = [];
  for (let r = 1; r <= setIds.length; r++) {
    for (const combo of combinations(setIds, r)) {
      const sets = combo.map((c) => setSymbolMap.get(c)!);
      const inAll = [...sets[0]].filter((sym) =>
        sets.every((s) => s.has(sym))
      );
      const others = setIds.filter((o) => !combo.includes(o));
      const excluded = new Set<string>();
      if (others.length) {
        for (const o of others)
          for (const sym of setSymbolMap.get(o)!) excluded.add(sym);
      }
      const regionSymbols = inAll.filter((sym) => !excluded.has(sym)).sort();
      if (!regionSymbols.length) continue;
      let weight = 0;
      for (const sym of regionSymbols)
        for (const src of combo)
          weight += contributions.get(sym)?.[src] ?? 0;
      vennRegions.push({
        sets: combo,
        stocks: regionSymbols,
        count: regionSymbols.length,
        weight: round(weight),
      });
    }
  }

  // summary metrics
  const totalHoldings = exposures.length;
  const overlapping = exposures.filter((e) => Object.keys(e.sources).length > 1);
  const totalWeightSum =
    exposures.reduce((a, e) => a + e.totalWeight, 0) || 1e-9;
  const overlapWeightSum = overlapping.reduce((a, e) => a + e.totalWeight, 0);
  const overlapPercent = round((overlapWeightSum / totalWeightSum) * 100, 2);
  const hhi = exposures.reduce(
    (a, e) => a + (e.totalWeight / totalWeightSum) ** 2,
    0
  );
  const diversificationScore =
    Math.round(Math.max(0, Math.min(100, (1 - hhi) * 100)) * 10) / 10;

  return {
    exposures,
    sectorAllocation,
    vennSets: subset,
    vennRegions,
    summary: {
      totalHoldings,
      overlappingHoldings: overlapping.length,
      overlapPercent,
      diversificationScore,
      herfindahlIndex: round(hhi),
      sourcesAnalyzed: vennSets.length,
    },
    generatedAt: new Date().toISOString(),
  };
}
