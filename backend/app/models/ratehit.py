from datetime import datetime

from sqlalchemy import BigInteger, DateTime, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from ..core.database import Base


class RateHit(Base):
    """One counted call for a speed limit (see core/ratelimit.py)."""
    __tablename__ = "rate_hits"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    bucket: Mapped[str] = mapped_column(String(40))
    key: Mapped[str] = mapped_column(String(100))
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    __table_args__ = (Index("ix_rate_hits_bucket_key_at", "bucket", "key", "at"),)
