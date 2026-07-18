// Realistic sample of what Zerodha Kite returns for /portfolio/holdings and
// /mf/holdings. Used only by the "Preview with sample data" demo so the import
// flow is visible without a real Zerodha account. Values are illustrative.
import type { KiteEquityHolding, KiteMfHolding } from "../kiteImport";

export const SAMPLE_EQUITY: KiteEquityHolding[] = [
  { tradingsymbol: "RELIANCE", quantity: 15, last_price: 2850 },
  { tradingsymbol: "HDFCBANK", quantity: 40, last_price: 1650 },
  { tradingsymbol: "INFY", quantity: 30, last_price: 1550 },
  { tradingsymbol: "TCS", quantity: 8, last_price: 3900 },
  { tradingsymbol: "TATAMOTORS", quantity: 60, last_price: 980 },
  // not in our dataset -> shows up as an "unmatched" holding
  { tradingsymbol: "IRCTC", quantity: 25, last_price: 820 },
];

export const SAMPLE_MF: KiteMfHolding[] = [
  { fund: "Parag Parikh Flexi Cap Fund - Direct Plan - Growth", quantity: 1200, last_price: 72 },
  { fund: "SBI Bluechip Fund - Direct Plan - Growth", quantity: 2500, last_price: 88 },
  { fund: "Axis Midcap Fund - Direct Plan - Growth", quantity: 1500, last_price: 95 },
  // debt fund not in our equity-overlap dataset -> "unmatched"
  { fund: "HDFC Corporate Bond Fund - Direct Plan - Growth", quantity: 3000, last_price: 30 },
];
