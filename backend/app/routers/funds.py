from fastapi import APIRouter

from ..data_store import load_funds, load_stocks

router = APIRouter()


@router.get("/funds")
def list_funds():
    return load_funds()


@router.get("/stocks")
def list_stocks():
    return load_stocks()
