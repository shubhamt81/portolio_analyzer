"""Zerodha Kite Connect integration — FREE-TIER, READ-ONLY, PER-SESSION.

We use only the account-state endpoints (holdings + mutual-fund holdings), which
already embed last_price and P&L, so no paid market-data subscription is needed.
This module deliberately implements NO order placement / trading.

Per-session model — nothing is baked into the deployment:
  * Each browser session brings its own Kite credentials at runtime. Either
    - "bring your own key": the user submits their own app's api_key + api_secret
      (used only in memory, for that session, never written to disk), or
    - "login only": if the server was started with KITE_API_KEY/KITE_API_SECRET
      env vars, a session can be created from those defaults so the user only
      does the Zerodha login.
  * We store per session (keyed by an httponly cookie): api_key, api_secret and,
    after login, the access_token. Tokens/secrets live in memory and are dropped
    on logout or when the daily token expires.

A server relay is unavoidable (Kite has no browser CORS, and the api_secret must
sign the token exchange) — but with this model the relay needs no pre-set keys.

Docs: https://kite.trade/docs/connect/v3/
"""
import hashlib
import os
import secrets
from typing import Dict, List, Optional

import httpx

from ..data_store import funds_by_id, stocks_by_symbol

KITE_API_BASE = "https://api.kite.trade"
KITE_LOGIN_BASE = "https://kite.trade/connect/login"


class KiteSession:
    def __init__(self, api_key: str, api_secret: str):
        self.api_key = api_key
        self.api_secret = api_secret
        self.access_token: Optional[str] = None


# session_id (from httponly cookie) -> KiteSession
_sessions: Dict[str, KiteSession] = {}


# ---- optional env defaults (enable "login only" mode) --------------------

def env_api_key() -> Optional[str]:
    return os.environ.get("KITE_API_KEY")


def env_api_secret() -> Optional[str]:
    return os.environ.get("KITE_API_SECRET")


def has_env_default() -> bool:
    return bool(env_api_key() and env_api_secret())


def frontend_origin() -> str:
    return os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173")


# ---- session lifecycle ----------------------------------------------------

def create_session(
    api_key: Optional[str] = None, api_secret: Optional[str] = None
) -> str:
    """Start a session from supplied credentials, or fall back to env defaults."""
    key = api_key or env_api_key()
    secret = api_secret or env_api_secret()
    if not key or not secret:
        raise ValueError("Kite api_key and api_secret are required.")
    session_id = secrets.token_urlsafe(24)
    _sessions[session_id] = KiteSession(key, secret)
    return session_id


def get_session(session_id: Optional[str]) -> Optional[KiteSession]:
    return _sessions.get(session_id) if session_id else None


def is_connected(session_id: Optional[str]) -> bool:
    s = get_session(session_id)
    return bool(s and s.access_token)


def login_url(session_id: str) -> str:
    s = _sessions[session_id]
    return f"{KITE_LOGIN_BASE}?v=3&api_key={s.api_key}"


def logout(session_id: Optional[str]) -> None:
    if session_id:
        _sessions.pop(session_id, None)


# ---- Kite calls -----------------------------------------------------------

async def exchange_request_token(session_id: str, request_token: str) -> None:
    """Exchange a request_token for an access_token using the SESSION's creds."""
    s = _sessions[session_id]
    checksum = hashlib.sha256(
        f"{s.api_key}{request_token}{s.api_secret}".encode()
    ).hexdigest()
    async with httpx.AsyncClient(timeout=15) as client:
        resp = await client.post(
            f"{KITE_API_BASE}/session/token",
            data={
                "api_key": s.api_key,
                "request_token": request_token,
                "checksum": checksum,
            },
            headers={"X-Kite-Version": "3"},
        )
    resp.raise_for_status()
    s.access_token = resp.json()["data"]["access_token"]


async def _get(session: KiteSession, path: str) -> list:
    headers = {
        "X-Kite-Version": "3",
        "Authorization": f"token {session.api_key}:{session.access_token}",
    }
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.get(f"{KITE_API_BASE}{path}", headers=headers)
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
    from ..data_store import load_funds

    target = _normalize_fund_name(kite_fund_name)
    if not target:
        return None
    for fund in load_funds():
        ours = _normalize_fund_name(fund.name)
        if ours and (ours in target or target in ours):
            return fund.id
    return None


async def get_portfolio(session_id: str) -> dict:
    """Fetch equity + MF holdings and map them onto our dataset."""
    session = _sessions[session_id]
    equity = await _get(session, "/portfolio/holdings")
    mf = await _get(session, "/mf/holdings")

    stocks_map = stocks_by_symbol()
    funds_map = funds_by_id()

    equity_rows = []
    for h in equity:
        qty = float(h.get("quantity", 0)) + float(h.get("t1_quantity", 0))
        last = float(h.get("last_price", 0) or 0)
        value = qty * last
        if value > 0:
            equity_rows.append((h.get("tradingsymbol", ""), value))

    mf_rows = []
    for h in mf:
        qty = float(h.get("quantity", 0) or 0)
        last = float(h.get("last_price", 0) or 0)
        value = qty * last
        if value > 0:
            mf_rows.append((h.get("fund", ""), value))

    total = sum(v for _, v in equity_rows) + sum(v for _, v in mf_rows) or 1e-9

    stocks: List[dict] = []
    unmatched_stocks: List[dict] = []
    for symbol, value in equity_rows:
        pct = round(value / total * 100, 2)
        stock = stocks_map.get(symbol)
        (stocks if stock else unmatched_stocks).append(
            {"symbol": symbol, "name": stock.name, "value": round(value, 2),
             "allocationPercent": pct}
            if stock
            else {"symbol": symbol, "value": round(value, 2),
                  "allocationPercent": pct}
        )

    funds: List[dict] = []
    unmatched_funds: List[dict] = []
    for fund_name, value in mf_rows:
        pct = round(value / total * 100, 2)
        fund_id = _match_fund_id(fund_name)
        if fund_id and fund_id in funds_map:
            funds.append(
                {"fundId": fund_id, "name": funds_map[fund_id].name,
                 "value": round(value, 2), "allocationPercent": pct}
            )
        else:
            unmatched_funds.append(
                {"name": fund_name, "value": round(value, 2),
                 "allocationPercent": pct}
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
