export interface StockHolding {
  symbol: string;
  weight: number;
}

export interface Fund {
  id: string;
  name: string;
  amc: string;
  category: string;
  expenseRatio: number;
  asOfDate: string;
  note?: string;
  holdings: StockHolding[];
}

export interface Stock {
  symbol: string;
  yfSymbol: string;
  name: string;
  sector: string;
}

export interface FundSelection {
  fundId: string;
  allocationPercent: number;
}

export interface StockSelection {
  symbol: string;
  allocationPercent: number;
}

export interface PortfolioRequest {
  totalAmount?: number | null;
  funds: FundSelection[];
  stocks: StockSelection[];
}

export interface ExposureRow {
  symbol: string;
  name: string;
  sector: string;
  sources: Record<string, number>;
  totalWeight: number;
  currentPrice: number | null;
  currentValue: number | null;
}

export interface SectorAllocation {
  sector: string;
  weight: number;
}

export interface VennSetData {
  id: string;
  label: string;
  kind: "fund" | "direct";
  stocks: string[];
  allocationPercent: number;
}

export interface VennRegion {
  sets: string[];
  stocks: string[];
  count: number;
  weight: number;
}

export interface OverlapSummary {
  totalHoldings: number;
  overlappingHoldings: number;
  overlapPercent: number;
  diversificationScore: number;
  herfindahlIndex: number;
  sourcesAnalyzed: number;
}

export interface AnalyzeResponse {
  exposures: ExposureRow[];
  sectorAllocation: SectorAllocation[];
  vennSets: VennSetData[];
  vennRegions: VennRegion[];
  summary: OverlapSummary;
  generatedAt: string;
}

export interface InsightsResponse {
  insight: string;
  model: string | null;
  isFallback: boolean;
}

export interface KiteStatus {
  relayAvailable: boolean;
  envDefault: boolean;
  connected: boolean;
}

export interface KitePortfolio {
  connected: boolean;
  totalValue: number;
  matchedValue: number;
  coveragePercent: number;
  funds: { fundId: string; name: string; value: number; allocationPercent: number }[];
  stocks: { symbol: string; name: string; value: number; allocationPercent: number }[];
  unmatchedFunds: { name: string; value: number; allocationPercent: number }[];
  unmatchedStocks: { symbol: string; value: number; allocationPercent: number }[];
}
