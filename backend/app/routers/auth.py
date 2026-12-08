from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.auth import end_session, optional_user, start_session
from ..core.config import ADMIN_EMAIL
from ..core.database import get_db
from ..core.passwords import burn_time, hash_password, verify_password
from ..core.ratelimit import RateLimit
from ..models.user import USER, User
from ..schemas import LoginIn, RegisterIn, UserOut

router = APIRouter(prefix="/api/auth", tags=["auth"])

# 20 tries per 10 minutes per address, for login and register together.
sign_in_limit = RateLimit(max_calls=20, per_seconds=10 * 60)


def _slow_down(request: Request) -> None:
    if not sign_in_limit.allow(request.client.host if request.client else "unknown"):
        raise HTTPException(429, "Previše pokušaja. Pokušaj ponovo za nekoliko minuta.")


@router.get("/me", response_model=UserOut | None)
def me(user: User | None = Depends(optional_user)):
    """The signed-in account, or null for a visitor (a public site: not being signed in is normal)."""
    return user


@router.post("/login", response_model=UserOut)
def login(data: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    _slow_down(request)
    user = db.scalar(select(User).where(User.email == data.email.strip().lower()))
    if user is None:
        burn_time(data.password)
        raise HTTPException(401, "Pogrešan email ili lozinka.")
    if not verify_password(data.password, user.password_hash):
        raise HTTPException(401, "Pogrešan email ili lozinka.")
    start_session(response, db, user)
    return user


@router.post("/register", response_model=UserOut, status_code=201)
def register(data: RegisterIn, request: Request, response: Response, db: Session = Depends(get_db)):
    _slow_down(request)
    email = str(data.email).strip().lower()
    if ADMIN_EMAIL and email == ADMIN_EMAIL:
        raise HTTPException(409, "Ova adresa je rezervisana.")
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "Račun s ovim emailom već postoji — prijavi se.")
    user = User(email=email, name=data.name.strip(), role=USER, password_hash=hash_password(data.password))
    db.add(user)
    db.commit()
    start_session(response, db, user)
    return user


@router.post("/logout", status_code=204)
def logout(response: Response):
    end_session(response)
