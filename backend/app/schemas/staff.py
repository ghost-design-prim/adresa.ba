from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr


class StaffOut(BaseModel):
    id: int
    email: str
    name: str | None
    role: str
    owner: bool
    can_change: bool
    last_login_at: datetime | None


class StaffIn(BaseModel):
    email: EmailStr
    role: str


class StaffRoleIn(BaseModel):
    role: str


class AccountOut(BaseModel):
    """Someone who has signed in to the site (to pick when adding to the team)."""
    model_config = ConfigDict(from_attributes=True)
    email: str
    name: str
