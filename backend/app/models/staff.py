"""The people who may open the admin panel, by email, with a role.

Everyone signs in to the site with Google (users). A signed-in account whose email is on this list
gets that role in the admin panel. People can be put on the list before they first sign in.
"""
from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from ..core.database import Base

OWNER = "owner"              # OWNER_EMAIL in .env. Can't be changed or removed in the app.
SUPER_ADMIN = "super_admin"  # can do everything the owner can
ADMIN = "admin"              # sees everything, changes nothing

RANK = {ADMIN: 1, SUPER_ADMIN: 2, OWNER: 3}
ASSIGNABLE = (SUPER_ADMIN, ADMIN)


class Staff(Base):
    __tablename__ = "staff"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    name: Mapped[str | None] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
