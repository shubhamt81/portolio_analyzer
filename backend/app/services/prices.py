import asyncio
import time
from typing import Dict, List, Tuple

import yfinance as yf

_cache: Dict[str, Tuple[float, float]] = {}
_CACHE_TTL_SECONDS = 60


def _fetch_prices_sync(yf_symbols: List[str]) -> Dict[str, float]:
    prices: Dict[str, float] = {}
    if not yf_symbols:
        return prices
    try:
        tickers = yf.Tickers(" ".join(yf_symbols))
    except Exception:
        return prices
    for sym in yf_symbols:
        try:
            ticker = tickers.tickers.get(sym)
            if ticker is None:
                continue
            fast = ticker.fast_info
            price = None
            for key in ("lastPrice", "last_price", "regularMarketPrice"):
                try:
                    price = fast[key]
                except Exception:
                    price = getattr(fast, key, None)
                if price:
                    break
            if price:
                prices[sym] = float(price)
        except Exception:
            continue
    return prices


async def get_live_prices(yf_symbols: List[str]) -> Dict[str, float]:
    now = time.time()
    result: Dict[str, float] = {}
    to_fetch: List[str] = []

    for sym in yf_symbols:
        cached = _cache.get(sym)
        if cached and now - cached[1] < _CACHE_TTL_SECONDS:
            result[sym] = cached[0]
        else:
            to_fetch.append(sym)

    if to_fetch:
        fetched = await asyncio.to_thread(_fetch_prices_sync, to_fetch)
        for sym, price in fetched.items():
            _cache[sym] = (price, now)
            result[sym] = price

    return result
