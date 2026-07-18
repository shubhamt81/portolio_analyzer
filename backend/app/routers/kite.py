import httpx
from fastapi import APIRouter, Cookie, HTTPException, Response
from fastapi.responses import RedirectResponse

from ..services import kite

router = APIRouter()

COOKIE = "kite_session"


@router.get("/kite/status")
def status(kite_session: str = Cookie(default=None)):
    return {
        "configured": kite.is_configured(),
        "connected": kite.is_connected(kite_session),
    }


@router.get("/kite/login")
def login():
    if not kite.is_configured():
        raise HTTPException(
            status_code=503,
            detail="Kite is not configured. Set KITE_API_KEY and KITE_API_SECRET.",
        )
    return {"loginUrl": kite.login_url()}


@router.get("/kite/callback")
async def callback(request_token: str = "", status: str = ""):
    """Kite redirects the browser here after login. Exchange, set cookie, bounce
    back to the frontend."""
    front = kite.frontend_origin()
    if status != "success" or not request_token:
        return RedirectResponse(url=f"{front}/?kite=error")
    try:
        session_id = await kite.exchange_request_token(request_token)
    except Exception:  # noqa: BLE001
        return RedirectResponse(url=f"{front}/?kite=error")

    resp = RedirectResponse(url=f"{front}/?kite=connected")
    resp.set_cookie(
        key=COOKIE,
        value=session_id,
        httponly=True,
        samesite="none",
        secure=True,
        max_age=60 * 60 * 12,  # tokens die daily anyway
    )
    return resp


@router.post("/kite/logout")
def logout(response: Response, kite_session: str = Cookie(default=None)):
    kite.logout(kite_session)
    response.delete_cookie(COOKIE)
    return {"connected": False}


@router.get("/kite/portfolio")
async def portfolio(kite_session: str = Cookie(default=None)):
    if not kite.is_connected(kite_session):
        raise HTTPException(status_code=401, detail="Not connected to Kite.")
    try:
        return await kite.get_portfolio(kite_session)
    except httpx.HTTPStatusError as exc:
        # token likely expired (daily) or revoked — force a reconnect
        kite.logout(kite_session)
        raise HTTPException(
            status_code=401,
            detail="Kite session expired — please reconnect.",
        ) from exc
