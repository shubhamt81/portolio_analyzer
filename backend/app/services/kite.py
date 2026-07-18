"""Zerodha Kite Connect integration — FREE-TIER, READ-ONLY.

We use only the account-state endpoints (holdings + mutual-fund holdings), which
already embed last_price and P&L, so no paid market-data subscription is needed.
This module deliberately implements NO order placement / trading.

Flow (OAuth-style):
  1. Frontend hits /api/kite/login -> we return Kite's login URL.
  2. User logs in on Kite; Kite redirects the browser to /api/kite/callback
     with a `request_token`.
  3. We exchange request_token + api_secret (SHA-256 checksum) for an
     access_token, store it server-side keyed by an httponly session cookie,
     and redirect back to the frontend.
  4. Frontend hits /api/kite/portfolio -> we fetch holdings and map them onto
     our fund/stock dataset with allocation % derived from current value.

Docs: https://kite.trade/docs/connect/v3/
"""
import hashlib
import os
import secrets
from typing import Dict, List, Optional, Tuple

import httpx

from ..data_store import funds_by_id, load_funds, stocks_by_symbol

KITE_API_BASE = "https://api.kite.trade"
KITE_LOGIN_BASE = "https://kite.trade/connect/login"

# session_id (from httponly cookie) -> access_token. In-memory: fine for a
# personal tool; swap for a real store if this ever becomes multi-user at scale.
_sessions: Dict[str, str] = {}


def api_key() -> Optional[str]:
    return os.environ.get("KITE_API_KEY")


def _api_secret() -> Optional[str]:
    return os.environ.get("KITE_API_SECRET")


def is_configured() -> bool:
    return bool(api_key() and _api_secret())


def frontend_origin() -> str:
    return os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173")


def login_url() -> str:
    return f"{KITE_LOGIN_BASE}?v=3&api_key={api_key()}"


def is_connected(session_id: Optional[str]) -> bool:
    return bool(session_id and session_id in _sessions)


def _headers(access_token: str) -> Dict[str, str]:
    return {
        "X-Kite-Version": "3",
        "Authorization": f"token {api_key()}:{access_token}",
    }


async def exchange_request_token(request_token: str) -> str:
    """Exchange a request_token for an access_token and return a new session id."""
    checksum = hashlib.sha256(
        f"{api_key()}{request_token}{_api_secret()}".encode()
    ).hexdigest()
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(
            f"{KITE_API_BASE}/session/token",
            data={
                "api_key": api_key(),
                "request_token": request_token,
                "checksum": checksum,
            },
            headers={"X-Kite-Version": "3"},
        )
    resp.raise_for_status()
    payload = resp.json()
    access_token = payload["data"]["access_token"]
    session_id = secrets.token_urlsafe(24)
    _sessions[session_id] = access_token
    return session_id


def logout(session_id: Optional[str]) -> None:
    if session_id:
        _sessions.pop(session_id, None)


async def _get(access_token: str, path: str) -> list:
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.get(
            f"{KITE_API_BASE}{path}", headers=_headers(access_token)
        )
    resp.raise_for_status()
    return resp.json().get("data", []) or []


def _normalize_fund_name(name: str) -> str:
    """Strip plan/option qualifiers so 'X - Direct Plan - Growth' ~ our 'X'."""
    n = name.lower()
    for junk in (
        "direct plan", "regular plan", "direct", "regular",
        "growth", "idcw", "dividend", "plan", "-", "(", ")",
    ):
        n = n.replace(junk, " ")
    return " ".join(n.split())


def _match_fund_id(kite_fund_name: str) -> Optional[str]:
    target = _normalize_fund_name(kite_fund_name)
    if not target:
        return None
    for fund in load_funds():
        ours = _normalize_fund_name(fund.name)
        # match if one normalized name contains the other (handles our shorter labels)
        if ours and (ours in target or target in ours):
            return fund.id
    return None


async def get_portfolio(session_id: str) -> dict:
    """Fetch equity + MF holdings and map them onto our dataset."""
    access_token = _sessions[session_id]
    equity, mf = (await _get(access_token, "/portfolio/holdings")), (
        await _get(access_token, "/mf/holdings")
    )

    stocks_map = stocks_by_symbol()
    funds_map = funds_by_id()

    # --- value everything first so we can compute portfolio weights ---
    equity_rows = []
    for h in equity:
        qty = float(h.get("quantity", 0)) + float(h.get("t1_quantity", 0))
        last = float(h.get("last_price", 0) or 0)
        value = qty * last
        if value <= 0:
            continue
        equity_rows.append((h.get("tradingsymbol", ""), value, h))

    mf_rows = []
    for h in mf:
        qty = float(h.get("quantity", 0) or 0)
        last = float(h.get("last_price", 0) or 0)
        value = qty * last
        if value <= 0:
            continue
        mf_rows.append((h.get("fund", ""), value, h))

    total = sum(v for _, v, _ in equity_rows) + sum(v for _, v, _ in mf_rows)
    total = total or 1e-9

    stocks: List[dict] = []
    unmatched_stocks: List[dict] = []
    for symbol, value, _h in equity_rows:
        pct = round(value / total * 100, 2)
        stock = stocks_map.get(symbol)
        if stock:
            stocks.append(
                {"symbol": symbol, "name": stock.name, "value": round(value, 2),
                 "allocationPercent": pct}
            )
        else:
            unmatched_stocks.append(
                {"symbol": symbol, "value": round(value, 2), "allocationPercent": pct}
            )

    funds: List[dict] = []
    unmatched_funds: List[dict] = []
    for fund_name, value, _h in mf_rows:
        pct = round(value / total * 100, 2)
        fund_id = _match_fund_id(fund_name)
        if fund_id and fund_id in funds_map:
            funds.append(
                {"fundId": fund_id, "name": funds_map[fund_id].name,
                 "value": round(value, 2), "allocationPercent": pct}
            )
        else:
            unmatched_funds.append(
                {"name": fund_name, "value": round(value, 2), "allocationPercent": pct}
            )

    matched_value = sum(f["value"] for f in funds) + sum(s["value"] for s in stocks)

    return {
        "connected": True,
        "totalValue": round(total, 2),
        "matchedValue": round(matched_value, 2),
        "coveragePercent": round(matched_value / total * 100, 1),
        "funds": funds,
        "stocks": stocks,
        "unmatchedFunds": unmatched_funds,
        "unmatchedStocks": unmatched_stocks,
    }
