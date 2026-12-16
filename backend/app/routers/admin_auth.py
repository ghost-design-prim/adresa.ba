"""Admin panel sign-in with Google (same flow as fiki-rentals-app).

/api/admin/auth/google/start sends the browser to Google; Google sends it back to .../callback with
a code. We swap the code for an ID token, check it, and look the email up on the staff list.
Only addresses on the list get in; anyone else lands on the "Nema pristupa" page.
"""
import ipaddress
import secrets

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core import google
from ..core.auth import (can_change, delete_cookie, end_staff_session, optional_staff, set_cookie, sign,
                         start_staff_session, unsign)
from ..core.database import get_db
from ..core.ratelimit import RateLimit, client_ip
from ..models.staff import OWNER, RANK, Staff
from ..schemas.staff import StaffOut

router = APIRouter(prefix="/api/admin/auth", tags=["admin sign-in"])

LOGIN_COOKIE = "adresa_google_login"
LOGIN_COOKIE_PATH = "/api/admin/auth/google"
LOGIN_MINUTES = 10

google_limit = RateLimit("google_sign_in", max_calls=30, per_seconds=10 * 60)


def staff_out(staff: Staff) -> StaffOut:
    return StaffOut(id=staff.id, email=staff.email, name=staff.name, role=staff.role,
                    owner=staff.role == OWNER, can_change=can_change(staff),
                    last_login_at=staff.last_login_at)


def _google_works_here(request: Request) -> bool:
    """Google refuses to send people back to a bare IP address."""
    try:
        ipaddress.ip_address(request.url.hostname or "")
        return False
    except ValueError:
        return True


@router.get("/config")
def config(request: Request):
    return {"google": google.enabled(), "google_here": google.enabled() and _google_works_here(request)}


@router.get("/me", response_model=StaffOut | None)
def me(staff: Staff | None = Depends(optional_staff)):
    """The signed-in staff member, or null."""
    return staff_out(staff) if staff else None


@router.post("/logout", status_code=204)
def logout(response: Response):
    end_staff_session(response)


def _redirect_uri(request: Request) -> str:
    return str(request.url_for("google_callback"))


def _back(path: str) -> RedirectResponse:
    res = RedirectResponse(path, status_code=303)
    delete_cookie(res, LOGIN_COOKIE, path=LOGIN_COOKIE_PATH)
    return res


def _fail(error: str) -> RedirectResponse:
    return _back(f"/admin?error={error}")


@router.get("/google/start")
def google_start(request: Request):
    if not google.enabled():
        return _fail("google_off")
    if not google_limit.allow(client_ip(request)):
        return _fail("too_many")
    state, nonce = secrets.token_urlsafe(24), secrets.token_urlsafe(24)
    verifier, challenge = google.new_pkce()
    res = RedirectResponse(google.auth_url(_redirect_uri(request), state, nonce, challenge), status_code=303)
    note = sign({"typ": "login", "state": state, "nonce": nonce, "verifier": verifier}, minutes=LOGIN_MINUTES)
    set_cookie(res, LOGIN_COOKIE, note, max_age=LOGIN_MINUTES * 60, path=LOGIN_COOKIE_PATH)
    return res


@router.get("/google/callback", name="google_callback")
def google_callback(request: Request, code: str = "", state: str = "", error: str = "",
                    db: Session = Depends(get_db)):
    if not google_limit.allow(client_ip(request)):
        return _fail("too_many")
    if error:
        return _fail("cancelled")
    note = unsign(request.cookies.get(LOGIN_COOKIE, ""), "login")
    if not note or not code or not secrets.compare_digest(state, note["state"]):
        return _fail("expired")
    try:
        id_token = google.exchange_code(code, note["verifier"], _redirect_uri(request))
        claims = google.verify_id_token(id_token, note["nonce"])
    except google.GoogleError:
        return _fail("google")
    staff = db.scalar(select(Staff).where(Staff.email == claims["email"].strip().lower()))
    if staff is None or staff.role not in RANK:
        return _back("/admin/nema-pristupa")
    staff.name = claims.get("name") or staff.name
    res = _back("/admin")
    start_staff_session(res, db, staff)
    return res
