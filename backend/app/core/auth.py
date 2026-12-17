"""Sign-in with a signed session cookie (same design as fiki-rentals).

Everyone signs in with Google (routers/auth.py) and gets one session cookie, `adresa_session`.
The admin panel is the same sign-in: a signed-in user whose email is on the staff list (with a
role) may open it. See optional_staff and admin_only below.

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

from ..models.staff import OWNER, RANK, SUPER_ADMIN, Staff
from ..models.user import AppSetting, User
from .config import COOKIE_SECURE, OWNER_EMAIL, SESSION_DAYS, SESSION_SECRET
from .database import get_db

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


def set_cookie(response: Response, name: str, value: str, max_age: int, path: str = "/") -> None:
    response.set_cookie(name, value, max_age=max_age, path=path, httponly=True, secure=COOKIE_SECURE, samesite="lax")


def delete_cookie(response: Response, name: str, path: str = "/") -> None:
    response.delete_cookie(name, path=path, httponly=True, secure=COOKIE_SECURE, samesite="lax")


def start_session(response: Response, db: Session, user: User) -> None:
    user.last_login_at = datetime.now(timezone.utc)
    db.commit()
    # "gen" lets the app sign out every device of one account at once (by raising session_gen).
    token = sign({"typ": "session", "sub": str(user.id), "gen": user.session_gen}, minutes=SESSION_DAYS * 24 * 60)
    set_cookie(response, SESSION_COOKIE, token, max_age=SESSION_DAYS * 24 * 3600)


def end_session(response: Response) -> None:
    delete_cookie(response, SESSION_COOKIE)


def ensure_owner(db: Session) -> None:
    """OWNER_EMAIL from .env is always on the staff list as the owner. The owner can't be changed or
    removed in the app: only by changing OWNER_EMAIL on the server and restarting, which also takes
    the old owner off the list (and signs them out)."""
    for old in db.scalars(select(Staff).where(Staff.role == OWNER, Staff.email != OWNER_EMAIL)):
        db.delete(old)
    if OWNER_EMAIL:
        staff = db.scalar(select(Staff).where(Staff.email == OWNER_EMAIL))
        if staff is None:
            db.add(Staff(email=OWNER_EMAIL, role=OWNER))
        else:
            staff.role = OWNER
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


def staff_for(db: Session, user: User | None) -> Staff | None:
    """The staff entry (role) of a signed-in user, found by their email, or None."""
    if user is None:
        return None
    staff = db.scalar(select(Staff).where(Staff.email == user.email))
    # Removing someone from the list deletes the row, which takes their access away at once.
    return staff if staff is not None and staff.role in RANK else None


def optional_staff(user: User | None = Depends(optional_user), db: Session = Depends(get_db)) -> Staff | None:
    return staff_for(db, user)


def can_change(staff: Staff) -> bool:
    """Super admins and the owner can change things; admins can only look."""
    return RANK.get(staff.role, 0) >= RANK[SUPER_ADMIN]


def admin_only(request: Request, user: User | None = Depends(optional_user), db: Session = Depends(get_db)) -> Staff:
    """For every admin address: the visitor must be signed in (401), be on the staff list (403), and
    any staff member may look (GET), only super admins and the owner may change anything
    (POST/PUT/PATCH/DELETE)."""
    if user is None:
        raise HTTPException(401, "Prijavi se Google računom za pristup admin panelu.")
    staff = staff_for(db, user)
    if staff is None:
        raise HTTPException(403, "Ovaj račun nema pristup admin panelu.")
    if request.method not in SAFE_METHODS and not can_change(staff):
        raise HTTPException(403, "Tvoja uloga (admin) može samo pregledati, ne i mijenjati.")
    return staff
