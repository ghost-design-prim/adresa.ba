from datetime import datetime

from sqlalchemy import DateTime, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from ..core.database import Base


class User(Base):
    """An account on the site (saved listings, viewings). Everyone signs in with Google; `google_sub` is
    Google's id for that account. Whether the account may open the admin panel is on the staff list
    (Staff), found by email.

    There are no passwords: email and password sign-in was removed when Google sign-in became the
    only way in (the old code is in git history, before migration 0004). Further ways to sign in may
    be added later; each should get its own column here, like google_sub."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    google_sub: Mapped[str | None] = mapped_column(String(255), unique=True)
    # Optional. Google doesn't give one and sign-in doesn't ask: the user adds it in Postavke, or agrees
    # to link the number they typed in a form. Forms fill it in for them.
    phone: Mapped[str | None] = mapped_column(String(50))
    # The Google profile photo's address (lh3.googleusercontent.com), refreshed at every sign-in;
    # shown in the account button. None when Google gives none.
    picture: Mapped[str | None] = mapped_column(String(1000))
    session_gen: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AppSetting(Base):
    __tablename__ = "app_settings"

    key: Mapped[str] = mapped_column(String(100), primary_key=True)
    value: Mapped[str] = mapped_column(Text)
