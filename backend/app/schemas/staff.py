from datetime import datetime

from pydantic import BaseModel, EmailStr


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
