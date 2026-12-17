from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Lead, Listing, User
from ..schemas import LeadIn
from .errors import Invalid, NotFound
from .viewings import phone_key


def create_lead(db: Session, data: LeadIn, user: User) -> Lead:
    """Only signed-in users send messages. The email is the account's, whatever the form says."""
    phone = data.phone.strip()
    if len(phone_key(phone)) < 6:
        raise Invalid("Upiši ispravan broj telefona.")
    lead = Lead(source=data.source, user_id=user.id, name=data.name.strip(), contact=f"{user.email} / {phone}",
                info=data.info.strip())
    if data.listing_id is not None:
        listing = db.get(Listing, data.listing_id)
        if listing:
            lead.listing_id, lead.listing_addr = listing.id, listing.addr
    db.add(lead)
    db.commit()
    return lead


def list_leads(db: Session) -> list[Lead]:
    return list(db.scalars(select(Lead).order_by(Lead.created_at.desc(), Lead.id.desc())).all())


def _get(db: Session, lead_id: int) -> Lead:
    lead = db.get(Lead, lead_id)
    if not lead:
        raise NotFound("Upit nije pronađen.")
    return lead


def set_done(db: Session, lead_id: int, done: bool) -> Lead:
    lead = _get(db, lead_id)
    lead.done = done
    db.commit()
    return lead


def delete_lead(db: Session, lead_id: int) -> None:
    db.delete(_get(db, lead_id))
    db.commit()
