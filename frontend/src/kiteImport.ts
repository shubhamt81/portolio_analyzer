// Client-side port of the backend's Kite holdings -> our-dataset mapping
// (backend/app/services/kite.py :: get_portfolio). Used by the "Preview with
// sample data" demo so the Kite import is visible with no backend, and it mirrors
// exactly what the real server-side integration returns.
import { FUNDS, STOCKS } from "./analysis";
import type { KitePortfolio } from "./types";

export interface KiteEquityHolding {
  tradingsymbol: string;
  quantity: number;
  t1_quantity?: number;
  last_price: number;
}

export interface KiteMfHolding {
  fund: string;
  quantity: number;
  last_price: number;
}

const stocksBySymbol = new Map(STOCKS.map((s) => [s.symbol, s]));

function round(n: number, dp = 2): number {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
}

function normalizeFundName(name: string): string {
  let n = name.toLowerCase();
  for (const junk of [
    "direct plan", "regular plan", "direct", "regular",
    "growth", "idcw", "dividend", "plan", "-", "(", ")",
  ]) {
    n = n.split(junk).join(" ");
  }
  return n.split(/\s+/).filter(Boolean).join(" ");
}

function matchFundId(kiteFundName: string): string | null {
  const target = normalizeFundName(kiteFundName);
  if (!target) return null;
  for (const fund of FUNDS) {
    const ours = normalizeFundName(fund.name);
    if (ours && (target.includes(ours) || ours.includes(target))) return fund.id;
  }
  return null;
}

export function importKiteHoldings(
  equity: KiteEquityHolding[],
  mf: KiteMfHolding[]
): KitePortfolio {
  const equityRows = equity
    .map((h) => ({
      symbol: h.tradingsymbol,
      value: (h.quantity + (h.t1_quantity ?? 0)) * h.last_price,
    }))
    .filter((r) => r.value > 0);

  const mfRows = mf
    .map((h) => ({ fund: h.fund, value: h.quantity * h.last_price }))
    .filter((r) => r.value > 0);

  const total =
    equityRows.reduce((a, r) => a + r.value, 0) +
    mfRows.reduce((a, r) => a + r.value, 0) || 1e-9;

  const stocks: KitePortfolio["stocks"] = [];
  const unmatchedStocks: KitePortfolio["unmatchedStocks"] = [];
  for (const r of equityRows) {
    const pct = round((r.value / total) * 100);
    const stock = stocksBySymbol.get(r.symbol);
    if (stock) {
      stocks.push({ symbol: r.symbol, name: stock.name, value: round(r.value), allocationPercent: pct });
    } else {
      unmatchedStocks.push({ symbol: r.symbol, value: round(r.value), allocationPercent: pct });
    }
  }

  const funds: KitePortfolio["funds"] = [];
  const unmatchedFunds: KitePortfolio["unmatchedFunds"] = [];
  for (const r of mfRows) {
    const pct = round((r.value / total) * 100);
    const fundId = matchFundId(r.fund);
    const fund = fundId ? FUNDS.find((f) => f.id === fundId) : null;
    if (fund) {
      funds.push({ fundId: fund.id, name: fund.name, value: round(r.value), allocationPercent: pct });
    } else {
      unmatchedFunds.push({ name: r.fund, value: round(r.value), allocationPercent: pct });
    }
  }

  const matchedValue =
    funds.reduce((a, f) => a + f.value, 0) + stocks.reduce((a, s) => a + s.value, 0);

  return {
    connected: true,
    totalValue: round(total),
    matchedValue: round(matchedValue),
    coveragePercent: round((matchedValue / total) * 100, 1),
    funds,
    stocks,
    unmatchedFunds,
    unmatchedStocks,
  };
}
