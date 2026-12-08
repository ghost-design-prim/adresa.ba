"""Viewings ("razgledi"): 45-minute slots with one agent.

Rules (same as the design, now enforced by the server):
- Weekdays 09:00-19:00, weekends 10:00-16:00, a slot every 45 minutes, in Sarajevo time.
- Bookings open from tomorrow up to 6 days ahead (no same-day bookings).
- A slot can be booked once (unique in the database) and not when the agent blocked it or the whole day.
- One upcoming viewing per listing per person and at most MAX_ACTIVE_VIEWINGS upcoming per person.
  A person is the signed-in account, or the phone number for visitors without an account.
"""
import re
import secrets
from datetime import date, datetime, time, timedelta

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..core.config import (MAX_ACTIVE_VIEWINGS, TIMEZONE, VIEWING_DAYS_AHEAD, VIEWING_MINUTES, WEEKDAY_HOURS,
                           WEEKEND_HOURS)
from ..models import BlockedSlot, Listing, User, Viewing
from ..schemas import BlockIn, ViewingIn
from .errors import Conflict, Invalid, NotFound

LENGTH = timedelta(minutes=VIEWING_MINUTES)


def now() -> datetime:
    return datetime.now(TIMEZONE)


def today() -> date:
    return now().date()


def phone_key(phone: str) -> str:
    """The same number written differently gives the same key: +387 61 111 222, 0038761111222, 061/111-222."""
    digits = re.sub(r"\D", "", phone)
    if digits.startswith("00"):
        digits = digits[2:]
    if digits.startswith("387"):
        digits = "0" + digits[3:]
    return digits[-12:]


def slot_times(day: date) -> list[datetime]:
    open_h, close_h = WEEKEND_HOURS if day.weekday() >= 5 else WEEKDAY_HOURS
    t = datetime.combine(day, time(open_h), TIMEZONE)
    end = datetime.combine(day, time(close_h), TIMEZONE)
    out = []
    while t + LENGTH <= end:
        out.append(t)
        t += LENGTH
    return out


def _days() -> list[date]:
    t0 = today()
    return [t0 + timedelta(days=i) for i in range(VIEWING_DAYS_AHEAD)]


def _taken(db: Session, start: date, end: date) -> set[datetime]:
    lo = datetime.combine(start, time(0), TIMEZONE)
    hi = datetime.combine(end + timedelta(days=1), time(0), TIMEZONE)
    rows = db.scalars(select(Viewing.starts_at).where(Viewing.starts_at >= lo, Viewing.starts_at < hi)).all()
    return {r.astimezone(TIMEZONE) for r in rows}


def _blocked(db: Session, start: date, end: date) -> tuple[set[date], set[datetime]]:
    rows = db.scalars(select(BlockedSlot).where(BlockedSlot.day >= start, BlockedSlot.day <= end)).all()
    days = {b.day for b in rows if b.all_day}
    slots = {b.starts_at.astimezone(TIMEZONE) for b in rows if not b.all_day and b.starts_at}
    return days, slots


def free_slots(db: Session, include_today: bool = False) -> dict[date, list[datetime]]:
    """Free slots for today + the next 6 days. Visitors can't book today; the admin's block panel can."""
    days = _days()
    taken = _taken(db, days[0], days[-1])
    blocked_days, blocked_slots = _blocked(db, days[0], days[-1])
    t_now = now()
    out = {}
    for d in days:
        if (d == days[0] and not include_today) or d in blocked_days:
            out[d] = []
            continue
        out[d] = [s for s in slot_times(d) if s > t_now and s not in taken and s not in blocked_slots]
    return out


def slots_overview(db: Session) -> dict:
    free = free_slots(db)
    next_free = next((s[0] for s in free.values() if s), None)
    return {"today": today(), "next_free": next_free,
            "days": [{"date": d, "slots": s} for d, s in free.items()]}


def _upcoming_filter():
    return Viewing.starts_at + LENGTH > now()


def _person_filter(user: User | None, key: str | None):
    conds = []
    if user is not None:
        conds.append(Viewing.user_id == user.id)
    if key:
        conds.append(Viewing.phone_key == key)
    return or_(*conds)


def book(db: Session, data: ViewingIn, user: User | None) -> Viewing:
    listing = db.get(Listing, data.listing_id)
    if not listing:
        raise NotFound("Oglas nije pronađen.")
    if data.starts_at.tzinfo is None:
        raise Invalid("Termin mora imati vremensku zonu.")
    start = data.starts_at.astimezone(TIMEZONE)
    key = phone_key(data.phone)
    if len(key) < 6:
        raise Invalid("Upiši ispravan broj telefona.")

    if start not in free_slots(db).get(start.date(), []):
        raise Conflict("Termin je upravo zauzet — izaberi drugi.")

    mine = list(db.scalars(select(Viewing).where(_upcoming_filter(), _person_filter(user, key))).all())
    if any(v.listing_id == listing.id for v in mine):
        raise Conflict("Već imaš zakazan razgled za ovaj oglas.")
    if len(mine) >= MAX_ACTIVE_VIEWINGS:
        raise Conflict(f"Imaš već {MAX_ACTIVE_VIEWINGS} zakazana razgleda — to je trenutni maksimum.")

    viewing = Viewing(starts_at=start, listing_id=listing.id, listing_addr=listing.addr, name=data.name.strip(),
                      phone=data.phone.strip(), phone_key=key, user_id=user.id if user else None,
                      token=secrets.token_urlsafe(24))
    db.add(viewing)
    try:
        db.commit()
    except IntegrityError:  # someone booked the same slot a moment earlier
        db.rollback()
        raise Conflict("Termin je upravo zauzet — izaberi drugi.")
    return viewing


def mine(db: Session, user: User | None, tokens: list[str]) -> list[Viewing]:
    conds = []
    if user is not None:
        conds.append(Viewing.user_id == user.id)
    if tokens:
        conds.append(Viewing.token.in_(tokens))
    if not conds:
        return []
    return list(db.scalars(select(Viewing).where(or_(*conds)).order_by(Viewing.starts_at)).all())


def cancel(db: Session, viewing_id: int, user: User | None, token: str | None) -> None:
    viewing = db.get(Viewing, viewing_id)
    if not viewing:
        raise NotFound("Razgled nije pronađen.")
    owner = (user is not None and (viewing.user_id == user.id or user.role == "admin")) or \
        (token is not None and secrets.compare_digest(token, viewing.token))
    if not owner:
        raise NotFound("Razgled nije pronađen.")
    db.delete(viewing)
    db.commit()


# ---- admin ----

def all_viewings(db: Session) -> dict:
    t = now()
    rows = list(db.scalars(select(Viewing).order_by(Viewing.starts_at)).all())
    upcoming = [v for v in rows if v.starts_at + LENGTH > t]
    past = sorted((v for v in rows if v.starts_at + LENGTH <= t), key=lambda v: v.starts_at, reverse=True)
    return {"upcoming": upcoming, "past": past}


def admin_delete(db: Session, viewing_id: int) -> None:
    viewing = db.get(Viewing, viewing_id)
    if not viewing:
        raise NotFound("Razgled nije pronađen.")
    db.delete(viewing)
    db.commit()


def list_blocks(db: Session) -> list[BlockedSlot]:
    t = now()
    rows = db.scalars(select(BlockedSlot).where(BlockedSlot.day >= t.date())
                      .order_by(BlockedSlot.day, BlockedSlot.starts_at)).all()
    return [b for b in rows if b.all_day or (b.starts_at and b.starts_at + LENGTH > t)]


def add_block(db: Session, data: BlockIn) -> list[BlockedSlot]:
    if data.day < today():
        raise Invalid("Ne može se blokirati prošli dan.")
    if data.all_day:
        for old in db.scalars(select(BlockedSlot).where(BlockedSlot.day == data.day, BlockedSlot.all_day)).all():
            db.delete(old)
        db.add(BlockedSlot(day=data.day, all_day=True))
    else:
        if not data.starts_at:
            raise Invalid("Izaberi termine ili označi cijeli dan.")
        valid = set(slot_times(data.day))
        for s in data.starts_at:
            if s.tzinfo is None or s.astimezone(TIMEZONE) not in valid:
                raise Invalid("Neispravan termin.")
            db.add(BlockedSlot(day=data.day, starts_at=s.astimezone(TIMEZONE), all_day=False))
    db.commit()
    return list_blocks(db)


def remove_block(db: Session, block_id: int) -> None:
    block = db.get(BlockedSlot, block_id)
    if not block:
        raise NotFound("Blokada nije pronađena.")
    db.delete(block)
    db.commit()


def prune_old_blocks(db: Session) -> None:
    for b in db.scalars(select(BlockedSlot).where(BlockedSlot.day < today())).all():
        db.delete(b)
    db.commit()
