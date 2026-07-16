import type {
  AnalyzeResponse,
  Fund,
  FundSelection,
  InsightsResponse,
  Stock,
  StockSelection,
} from "./types";

// In dev, Vite proxies "/api" to the backend (see vite.config.ts).
// In production, set VITE_API_BASE to your deployed backend origin,
// e.g. "https://your-backend.onrender.com/api".
const BASE = import.meta.env.VITE_API_BASE ?? "/api";

async function jsonFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed: ${res.status}`);
  }
  return res.json();
}

export function fetchFunds(): Promise<Fund[]> {
  return jsonFetch("/funds");
}

export function fetchStocks(): Promise<Stock[]> {
  return jsonFetch("/stocks");
}

export function analyzePortfolio(
  funds: FundSelection[],
  stocks: StockSelection[],
  totalAmount: number | null
): Promise<AnalyzeResponse> {
  return jsonFetch("/portfolio/analyze", {
    method: "POST",
    body: JSON.stringify({ funds, stocks, totalAmount }),
  });
}

export function fetchInsights(
  analysis: AnalyzeResponse,
  funds: FundSelection[],
  stocks: StockSelection[]
): Promise<InsightsResponse> {
  return jsonFetch("/insights", {
    method: "POST",
    body: JSON.stringify({ analysis, funds, stocks }),
  });
}
