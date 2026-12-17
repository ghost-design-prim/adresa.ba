from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..core.auth import admin_only, current_user, optional_user
from ..core.database import get_db
from ..core.ratelimit import RateLimit, client_ip
from ..models import User
from ..schemas import BlockIn, BlockOut, MyViewingsIn, SlotsOut, ViewingCancelIn, ViewingIn, ViewingOut
from ..schemas.common import LocalTime
from ..schemas.viewing import ViewingCreated
from ..services import viewings as service

router = APIRouter(prefix="/api", tags=["viewings"])
ADMIN = [Depends(admin_only)]

booking_limit = RateLimit("bookings", max_calls=15, per_seconds=10 * 60)


@router.get("/viewings/slots", response_model=SlotsOut)
def slots(db: Session = Depends(get_db)):
    return service.slots_overview(db)


@router.post("/viewings", response_model=ViewingCreated, status_code=201)
def book(data: ViewingIn, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Signed-in users only (401 otherwise). Viewings booked earlier without an account can still be
    seen and cancelled with their token (below)."""
    if not booking_limit.allow(client_ip(request)):
        raise HTTPException(429, "Previše pokušaja. Pokušaj ponovo za nekoliko minuta.")
    return service.book(db, data, user)


@router.post("/viewings/mine", response_model=list[ViewingOut])
def mine(data: MyViewingsIn, user: User | None = Depends(optional_user), db: Session = Depends(get_db)):
    """The visitor's own viewings: those of their account, plus those whose cancel tokens their browser kept."""
    return service.mine(db, user, data.tokens)


@router.post("/viewings/{viewing_id}/cancel", status_code=204)
def cancel(viewing_id: int, data: ViewingCancelIn, user: User | None = Depends(optional_user),
           db: Session = Depends(get_db)):
    service.cancel(db, viewing_id, user, data.token)


# ---- admin ----

class AdminViewings(BaseModel):
    upcoming: list[ViewingOut]
    past: list[ViewingOut]


class AdminSlotDay(BaseModel):
    date: str
    slots: list[LocalTime]


@router.get("/admin/viewings", response_model=AdminViewings, dependencies=ADMIN)
def admin_viewings(db: Session = Depends(get_db)):
    return service.all_viewings(db)


@router.delete("/admin/viewings/{viewing_id}", status_code=204, dependencies=ADMIN)
def admin_delete_viewing(viewing_id: int, db: Session = Depends(get_db)):
    service.admin_delete(db, viewing_id)


@router.get("/admin/free-slots", response_model=list[AdminSlotDay], dependencies=ADMIN)
def admin_free_slots(db: Session = Depends(get_db)):
    return [{"date": d.isoformat(), "slots": s} for d, s in service.free_slots(db, include_today=True).items()]


@router.get("/admin/blocks", response_model=list[BlockOut], dependencies=ADMIN)
def list_blocks(db: Session = Depends(get_db)):
    return service.list_blocks(db)


@router.post("/admin/blocks", response_model=list[BlockOut], status_code=201, dependencies=ADMIN)
def add_block(data: BlockIn, db: Session = Depends(get_db)):
    return service.add_block(db, data)


@router.delete("/admin/blocks/{block_id}", status_code=204, dependencies=ADMIN)
def remove_block(block_id: int, db: Session = Depends(get_db)):
    service.remove_block(db, block_id)
