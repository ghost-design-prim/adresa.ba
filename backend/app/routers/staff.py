"""Who may open the admin panel. Everyone on the list can see it; super admins and the owner can
add people, change their role or remove them (see admin_only). The owner can't be changed or
removed here, and nobody can change their own entry."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..core.auth import admin_only
from ..core.database import get_db
from ..models.staff import ASSIGNABLE, OWNER, RANK, Staff
from ..schemas.staff import StaffIn, StaffOut, StaffRoleIn
from .admin_auth import staff_out

router = APIRouter(prefix="/api/admin/staff", tags=["admin staff"])


def _role(role: str) -> str:
    if role not in ASSIGNABLE:
        raise HTTPException(422, "Izaberi ulogu: Super admin ili Admin.")
    return role


def _target(db: Session, staff_id: int, me: Staff) -> Staff:
    staff = db.get(Staff, staff_id)
    if staff is None:
        raise HTTPException(404, "Ta osoba nije na listi.")
    if staff.role == OWNER:
        raise HTTPException(409, "Vlasnik se ne može mijenjati ni ukloniti iz aplikacije.")
    if staff.id == me.id:
        raise HTTPException(409, "Ne možeš mijenjati svoj pristup. Zamoli drugog super admina.")
    return staff


@router.get("", response_model=list[StaffOut])
def list_staff(db: Session = Depends(get_db), me: Staff = Depends(admin_only)):
    people = db.scalars(select(Staff).order_by(Staff.created_at, Staff.id)).all()
    return [staff_out(s) for s in sorted(people, key=lambda s: -RANK.get(s.role, 0))]


@router.post("", response_model=StaffOut, status_code=201)
def add_staff(data: StaffIn, db: Session = Depends(get_db), me: Staff = Depends(admin_only)):
    role = _role(data.role)
    email = str(data.email).strip().lower()
    if db.scalar(select(Staff.id).where(Staff.email == email)):
        raise HTTPException(409, f"{email} je već na listi.")
    staff = Staff(email=email, role=role)
    db.add(staff)
    db.commit()
    return staff_out(staff)


@router.put("/{staff_id}", response_model=StaffOut)
def change_role(staff_id: int, data: StaffRoleIn, db: Session = Depends(get_db), me: Staff = Depends(admin_only)):
    staff = _target(db, staff_id, me)
    staff.role = _role(data.role)
    db.commit()
    return staff_out(staff)


@router.delete("/{staff_id}", status_code=204)
def remove_staff(staff_id: int, db: Session = Depends(get_db), me: Staff = Depends(admin_only)):
    db.delete(_target(db, staff_id, me))
    db.commit()
