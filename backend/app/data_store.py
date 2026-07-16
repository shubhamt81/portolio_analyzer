import json
from functools import lru_cache
from pathlib import Path
from typing import Dict, List

from .models import Fund, Stock

DATA_DIR = Path(__file__).parent / "data"


@lru_cache
def load_funds() -> List[Fund]:
    raw = json.loads((DATA_DIR / "funds.json").read_text(encoding="utf-8"))
    return [Fund(**f) for f in raw]


@lru_cache
def load_stocks() -> List[Stock]:
    raw = json.loads((DATA_DIR / "stocks.json").read_text(encoding="utf-8"))
    return [Stock(**s) for s in raw]


@lru_cache
def funds_by_id() -> Dict[str, Fund]:
    return {f.id: f for f in load_funds()}


@lru_cache
def stocks_by_symbol() -> Dict[str, Stock]:
    return {s.symbol: s for s in load_stocks()}
