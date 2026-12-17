"""Sign in with Google, for everyone (visitors and the admin panel alike).

/api/auth/google/start sends the browser to Google; Google sends it back to .../callback with a
code. We swap the code for an ID token, check it (core/google.py), then find or make the account:

  1. an account already tied to this Google account (its `sub`, which never changes), else
  2. an account with the same email, which is then tied to this Google account. Safe because Google
     must have verified the email (verify_id_token refuses it otherwise), and an account is only
     ever tied to one Google account, else
  3. a new account.

Whether the account may open the admin panel is decided by the staff list (core/auth.py).
"""
import ipaddress
import secrets
from datetime import datetime, timezone
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core import google
from ..core.auth import current_user, delete_cookie, end_session, optional_user, set_cookie, sign, staff_for, start_session, unsign
from ..core.database import get_db
from ..core.ratelimit import RateLimit, client_ip
from ..models.user import User
from ..schemas import UserOut
from ..schemas.auth import PhoneIn
from ..services.viewings import phone_key

router = APIRouter(prefix="/api/auth", tags=["auth"])

LOGIN_COOKIE = "adresa_google_login"
LOGIN_COOKIE_PATH = "/api/auth/google"
LOGIN_MINUTES = 10

google_limit = RateLimit("google_sign_in", max_calls=30, per_seconds=10 * 60)


def _google_works_here(request: Request) -> bool:
    """Google refuses to send people back to a bare IP address."""
    try:
        ipaddress.ip_address(request.url.hostname or "")
        return False
    except ValueError:
        return True


def _safe_next(path: str) -> str:
    """Only a path on this site: never another site (//evil.com, /\\evil.com, https://...)."""
    if not path.startswith("/") or path.startswith("//") or "\\" in path or len(path) > 300:
        return "/"
    return path


@router.get("/config")
def config(request: Request):
    return {"google": google.enabled(), "google_here": google.enabled() and _google_works_here(request)}


@router.get("/me", response_model=UserOut | None)
def me(user: User | None = Depends(optional_user), db: Session = Depends(get_db)):
    """The signed-in account with its admin role (null for none), or null for a visitor."""
    if user is None:
        return None
    return _out(db, user)


def _out(db: Session, user: User) -> UserOut:
    staff = staff_for(db, user)
    return UserOut(id=user.id, email=user.email, name=user.name, phone=user.phone, picture=user.picture,
                   role=staff.role if staff else None)


@router.put("/phone", response_model=UserOut)
def set_phone(data: PhoneIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """The account's phone number (Postavke, or "link this number" after a form). Empty removes it."""
    phone = (data.phone or "").strip()
    if phone and len(phone_key(phone)) < 6:
        raise HTTPException(400, "Upiši ispravan broj telefona.")
    user.phone = phone or None
    db.commit()
    return _out(db, user)


@router.post("/logout", status_code=204)
def logout(response: Response):
    end_session(response)


def _redirect_uri(request: Request) -> str:
    return str(request.url_for("google_callback"))


def _back(path: str) -> RedirectResponse:
    res = RedirectResponse(path, status_code=303)
    delete_cookie(res, LOGIN_COOKIE, path=LOGIN_COOKIE_PATH)
    return res


def _fail(error: str) -> RedirectResponse:
    return _back(f"/prijava?error={error}")


@router.get("/google/start")
def google_start(request: Request, next: str = "/"):
    if not google.enabled():
        return _fail("google_off")
    if not google_limit.allow(client_ip(request)):
        return _fail("too_many")
    state, nonce = secrets.token_urlsafe(24), secrets.token_urlsafe(24)
    verifier, challenge = google.new_pkce()
    res = RedirectResponse(google.auth_url(_redirect_uri(request), state, nonce, challenge), status_code=303)
    note = sign({"typ": "login", "state": state, "nonce": nonce, "verifier": verifier, "next": _safe_next(next)},
                minutes=LOGIN_MINUTES)
    set_cookie(res, LOGIN_COOKIE, note, max_age=LOGIN_MINUTES * 60, path=LOGIN_COOKIE_PATH)
    return res


def find_or_create_account(db: Session, claims: dict) -> User | None:
    """The account for these (verified) Google claims; None if the email belongs to an account that is
    already tied to a different Google account."""
    sub, email = str(claims["sub"]), claims["email"].strip().lower()
    name = (claims.get("name") or "").strip()[:200]
    user = db.scalar(select(User).where(User.google_sub == sub))
    if user is None:
        user = db.scalar(select(User).where(User.email == email))
        if user is not None and user.google_sub is not None:
            return None
        if user is None:
            user = User(email=email, name=name or email.split("@")[0])
            db.add(user)
        user.google_sub = sub
    elif user.email != email and not db.scalar(select(User.id).where(User.email == email)):
        user.email = email  # the Google account's address changed: follow it
    if name:
        user.name = name
    user.picture = google_picture(claims.get("picture"))
    db.flush()
    return user


def google_picture(url) -> str | None:
    """The profile photo address from Google's claims, if it is one: an https address on Google's own
    photo host (the site's Content-Security-Policy allows images only from there). Anything else: None."""
    if not isinstance(url, str) or len(url) > 1000:
        return None
    try:
        parts = urlsplit(url)
    except ValueError:
        return None
    host = (parts.hostname or "").lower()
    if parts.scheme != "https" or not (host == "googleusercontent.com" or host.endswith(".googleusercontent.com")):
        return None
    return url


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
    user = find_or_create_account(db, claims)
    if user is None:
        return _fail("email_taken")
    staff = staff_for(db, user)
    if staff is not None:  # keep the team list's name and "last seen" up to date
        staff.name = user.name
        staff.last_login_at = datetime.now(timezone.utc)
    res = _back(_safe_next(note.get("next", "/")))
    start_session(res, db, user)  # commits
    return res
