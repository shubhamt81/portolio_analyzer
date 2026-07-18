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

// The Kite relay can be a built-in backend (VITE_API_BASE) OR a URL the user
// enters at runtime in the Connect popup (persisted so it survives the OAuth
// redirect). This lets the static site connect to any relay the user deploys.
let kiteRelayBase: string | null =
  (typeof localStorage !== "undefined" && localStorage.getItem("kiteRelay")) ||
  (import.meta.env.VITE_API_BASE as string | undefined) ||
  null;

export function getKiteRelay(): string | null {
  return kiteRelayBase;
}

export function setKiteRelay(url: string | null): void {
  kiteRelayBase = url ? url.replace(/\/+$/, "") : null;
  try {
    if (kiteRelayBase) localStorage.setItem("kiteRelay", kiteRelayBase);
    else localStorage.removeItem("kiteRelay");
  } catch {
    /* ignore storage errors */
  }
}

async function kiteFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${kiteRelayBase}${path}`, {
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Request failed: ${res.status}`);
  }
  return res.json();
}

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
  if (!kiteRelayBase) return off;
  try {
    return await kiteFetch("/kite/status");
  } catch {
    return off;
  }
}

// Start a per-session connection against the current relay. Pass the user's own
// {apiKey, apiSecret} to bring their own Kite app, or omit to use the relay's
// env defaults. Returns the Kite login URL to redirect to.
export async function kiteCreateSession(creds?: {
  apiKey: string;
  apiSecret: string;
}): Promise<string> {
  const { loginUrl } = await kiteFetch<{ loginUrl: string }>("/kite/session", {
    method: "POST",
    body: JSON.stringify(creds ?? {}),
  });
  return loginUrl;
}

export function fetchKitePortfolio(): Promise<KitePortfolio> {
  return kiteFetch("/kite/portfolio");
}
