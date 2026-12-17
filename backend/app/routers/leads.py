from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from ..core.auth import admin_only, current_user
from ..core.database import get_db
from ..core.ratelimit import RateLimit, client_ip
from ..models import User
from ..schemas import LeadIn, LeadOut, LeadPatch
from ..services import leads as service

router = APIRouter(prefix="/api/leads", tags=["leads"])
ADMIN = [Depends(admin_only)]

lead_limit = RateLimit("leads", max_calls=10, per_seconds=10 * 60)


@router.post("", status_code=201)
def create_lead(data: LeadIn, request: Request, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Signed-in users only (401 otherwise): every message comes from a Google account."""
    if not lead_limit.allow(client_ip(request)):
        raise HTTPException(429, "Previše poruka zaredom. Pokušaj ponovo za nekoliko minuta.")
    service.create_lead(db, data, user)
    return {"ok": True}


@router.get("", response_model=list[LeadOut], dependencies=ADMIN)
def list_leads(db: Session = Depends(get_db)):
    return service.list_leads(db)


@router.patch("/{lead_id}", response_model=LeadOut, dependencies=ADMIN)
def update_lead(lead_id: int, data: LeadPatch, db: Session = Depends(get_db)):
    return service.set_done(db, lead_id, data.done)


@router.delete("/{lead_id}", status_code=204, dependencies=ADMIN)
def delete_lead(lead_id: int, db: Session = Depends(get_db)):
    service.delete_lead(db, lead_id)
