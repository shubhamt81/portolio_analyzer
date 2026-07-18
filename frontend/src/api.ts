import type {
  AnalyzeResponse,
  Fund,
  FundSelection,
  InsightsResponse,
  KitePortfolio,
  KiteStatus,
  Stock,
  StockSelection,
} from "./types";
import { analyzePortfolioLocal, FUNDS, STOCKS } from "./analysis";
import { buildLocalInsight } from "./insight";

// If VITE_API_BASE is set, talk to the Python backend (adds live prices +
// Claude-powered insights). Otherwise run fully in the browser off the bundled
// dataset — this is what makes static hosting (GitHub Pages) work.
const API_BASE = import.meta.env.VITE_API_BASE;
export const HAS_BACKEND = Boolean(API_BASE);

async function jsonFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    credentials: "include", // send the Kite session cookie on cross-origin calls
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed: ${res.status}`);
  }
  return res.json();
}

export async function fetchFunds(): Promise<Fund[]> {
  return HAS_BACKEND ? jsonFetch("/funds") : FUNDS;
}

export async function fetchStocks(): Promise<Stock[]> {
  return HAS_BACKEND ? jsonFetch("/stocks") : STOCKS;
}

export async function analyzePortfolio(
  funds: FundSelection[],
  stocks: StockSelection[],
  totalAmount: number | null
): Promise<AnalyzeResponse> {
  if (HAS_BACKEND) {
    return jsonFetch("/portfolio/analyze", {
      method: "POST",
      body: JSON.stringify({ funds, stocks, totalAmount }),
    });
  }
  return analyzePortfolioLocal(funds, stocks);
}

export async function fetchInsights(
  analysis: AnalyzeResponse,
  funds: FundSelection[],
  stocks: StockSelection[]
): Promise<InsightsResponse> {
  if (HAS_BACKEND) {
    return jsonFetch("/insights", {
      method: "POST",
      body: JSON.stringify({ analysis, funds, stocks }),
    });
  }
  return {
    insight: buildLocalInsight(analysis),
    model: null,
    isFallback: true,
  };
}

// --- Zerodha Kite (read-only import) — only meaningful with a backend ---

export async function kiteStatus(): Promise<KiteStatus> {
  const off = { relayAvailable: false, envDefault: false, connected: false };
  if (!HAS_BACKEND) return off;
  try {
    return await jsonFetch("/kite/status");
  } catch {
    return off;
  }
}

// Start a per-session connection. Pass the user's own {apiKey, apiSecret} to
// bring their own Kite app, or omit to use the server's env defaults. Returns
// the Kite login URL to redirect to.
export async function kiteCreateSession(creds?: {
  apiKey: string;
  apiSecret: string;
}): Promise<string> {
  const { loginUrl } = await jsonFetch<{ loginUrl: string }>("/kite/session", {
    method: "POST",
    body: JSON.stringify(creds ?? {}),
  });
  return loginUrl;
}

export function fetchKitePortfolio(): Promise<KitePortfolio> {
  return jsonFetch("/kite/portfolio");
}
