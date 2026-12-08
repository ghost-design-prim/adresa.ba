"""Sign-in with a signed session cookie (same design as fiki-rentals, with email + password instead of Google).

The cookie holds a JWT signed with a secret the app makes on first start and keeps in the database.
It is HttpOnly, Secure and SameSite=Lax. Every change (POST/PUT/PATCH/DELETE) also needs the
X-Requested-With header that only our own frontend sends (extra CSRF protection).
"""
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models.user import ADMIN, AppSetting, User
from .config import ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD, COOKIE_SECURE, SESSION_DAYS, SESSION_SECRET
from .database import get_db
from .passwords import hash_password, verify_password

SESSION_COOKIE = "adresa_session"
CSRF_HEADER = "X-Requested-With"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}

_secret: str | None = SESSION_SECRET or None


def load_secret(db: Session) -> None:
    global _secret
    if SESSION_SECRET:
        _secret = SESSION_SECRET
        return
    row = db.get(AppSetting, "session_secret")
    if row is None:
        row = AppSetting(key="session_secret", value=secrets.token_urlsafe(48))
        db.add(row)
        db.commit()
    _secret = row.value


def sign(payload: dict, minutes: float) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({**payload, "iat": now, "exp": now + timedelta(minutes=minutes)}, _secret, algorithm="HS256")


def unsign(token: str, typ: str) -> dict | None:
    try:
        data = jwt.decode(token, _secret, algorithms=["HS256"], options={"require": ["exp", "iat"]})
    except jwt.PyJWTError:
        return None
    return data if data.get("typ") == typ else None


def start_session(response: Response, db: Session, user: User) -> None:
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()
    # "gen" lets a password change sign out every other device.
    token = sign({"typ": "session", "sub": str(user.id), "gen": user.session_gen}, minutes=SESSION_DAYS * 24 * 60)
    response.set_cookie(SESSION_COOKIE, token, max_age=SESSION_DAYS * 24 * 3600, path="/",
                        httponly=True, secure=COOKIE_SECURE, samesite="lax")


def end_session(response: Response) -> None:
    response.delete_cookie(SESSION_COOKIE, path="/", httponly=True, secure=COOKIE_SECURE, samesite="lax")


def ensure_admin(db: Session) -> None:
    """Create the admin from ADMIN_EMAIL / ADMIN_PASSWORD, or bring it back in line with them."""
    if not (ADMIN_EMAIL and ADMIN_PASSWORD):
        return
    user = db.scalar(select(User).where(User.email == ADMIN_EMAIL))
    if user is None:
        user = User(email=ADMIN_EMAIL, name=ADMIN_NAME, role=ADMIN, password_hash=hash_password(ADMIN_PASSWORD))
        db.add(user)
    else:
        user.role = ADMIN
        if not verify_password(ADMIN_PASSWORD, user.password_hash):
            user.password_hash = hash_password(ADMIN_PASSWORD)
            user.session_gen += 1
    db.commit()


def require_app_header(request: Request) -> None:
    if request.method not in SAFE_METHODS and not request.headers.get(CSRF_HEADER):
        raise HTTPException(403, "Zahtjev je blokiran: nije poslan iz Adresa aplikacije.")


def optional_user(request: Request, db: Session = Depends(get_db)) -> User | None:
    data = unsign(request.cookies.get(SESSION_COOKIE, ""), "session")
    if not data or not str(data.get("sub", "")).isdigit():
        return None
    user = db.get(User, int(data["sub"]))
    if user is None or data.get("gen", 0) != user.session_gen:
        return None
    return user


def current_user(user: User | None = Depends(optional_user)) -> User:
    if user is None:
        raise HTTPException(401, "Nisi prijavljen/a.")
    return user


def admin_only(user: User = Depends(current_user)) -> User:
    if user.role != ADMIN:
        raise HTTPException(403, "Ovaj račun nema pristup admin panelu.")
    return user
