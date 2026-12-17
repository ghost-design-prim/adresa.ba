"""The admin panel's view of the signed-in account: its role on the staff list.

Signing in is the same Google sign-in as for everyone (routers/auth.py); whether that account may
open the admin panel, and what it may do there, is decided by the staff list (core/auth.py).
"""
from fastapi import APIRouter, Depends

from ..core.auth import can_change, optional_staff
from ..models.staff import OWNER, Staff
from ..schemas.staff import StaffOut

router = APIRouter(prefix="/api/admin/auth", tags=["admin sign-in"])


def staff_out(staff: Staff) -> StaffOut:
    return StaffOut(id=staff.id, email=staff.email, name=staff.name, role=staff.role,
                    owner=staff.role == OWNER, can_change=can_change(staff),
                    last_login_at=staff.last_login_at)


@router.get("/me", response_model=StaffOut | None)
def me(staff: Staff | None = Depends(optional_staff)):
    """The signed-in account's place on the staff list, or null (not signed in, or not on the list)."""
    return staff_out(staff) if staff else None
