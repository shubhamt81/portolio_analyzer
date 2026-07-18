from typing import Optional

import httpx
from fastapi import APIRouter, Cookie, HTTPException, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel

from ..services import kite

router = APIRouter()

COOKIE = "kite_session"


class SessionRequest(BaseModel):
    apiKey: Optional[str] = None
    apiSecret: Optional[str] = None


def _set_cookie(resp: Response, session_id: str) -> None:
    resp.set_cookie(
        key=COOKIE,
        value=session_id,
        httponly=True,
        samesite="none",
        secure=True,
        max_age=60 * 60 * 12,  # tokens die daily anyway
    )


@router.get("/kite/status")
def status(kite_session: str = Cookie(default=None)):
    # `relayAvailable` is implicitly true (this backend IS the relay).
    return {
        "relayAvailable": True,
        "envDefault": kite.has_env_default(),
        "connected": kite.is_connected(kite_session),
    }


@router.post("/kite/session")
def create_session(body: SessionRequest, response: Response):
    """Start a per-session Kite connection.

    Send your own {apiKey, apiSecret} to bring your own app, or send an empty
    body to use the server's KITE_API_KEY/SECRET defaults (login-only mode).
    Credentials are held only in memory for this session.
    """
    try:
        session_id = kite.create_session(body.apiKey, body.apiSecret)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    _set_cookie(response, session_id)
    return {"loginUrl": kite.login_url(session_id)}


@router.get("/kite/callback")
async def callback(
    request_token: str = "",
    status: str = "",
    kite_session: str = Cookie(default=None),
):
    """Kite redirects the browser here after login."""
    front = kite.frontend_origin()
    session = kite.get_session(kite_session)
    if status != "success" or not request_token or session is None:
        return RedirectResponse(url=f"{front}/?kite=error")
    try:
        await kite.exchange_request_token(kite_session, request_token)
    except Exception:  # noqa: BLE001
        return RedirectResponse(url=f"{front}/?kite=error")
    return RedirectResponse(url=f"{front}/?kite=connected")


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
        kite.logout(kite_session)
        raise HTTPException(
            status_code=401, detail="Kite session expired — please reconnect."
        ) from exc
