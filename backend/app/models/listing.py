from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, LargeBinary, Numeric, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..core.database import Base

DEALS = ("prodaja", "najam")
TYPES = ("stan", "kuca", "poslovni")
MUNICIPALITIES = {
    "stari-grad": "Stari Grad", "centar": "Centar", "novo-sarajevo": "Novo Sarajevo",
    "novi-grad": "Novi Grad", "ilidza": "Ilidža", "vogosca": "Vogošća",
}
GRADIENTS = ("p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8")


class Listing(Base):
    __tablename__ = "listings"
    __table_args__ = (
        CheckConstraint("deal IN ('prodaja', 'najam')", name="deal_valid"),
        CheckConstraint("type IN ('stan', 'kuca', 'poslovni')", name="type_valid"),
        CheckConstraint("price > 0", name="price_positive"),
        CheckConstraint("m2 > 0", name="m2_positive"),
        CheckConstraint("rooms > 0", name="rooms_positive"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    addr: Mapped[str] = mapped_column(String(200))
    deal: Mapped[str] = mapped_column(String(10), index=True)
    mun: Mapped[str] = mapped_column(String(40), index=True)
    type: Mapped[str] = mapped_column(String(20), index=True)
    price: Mapped[int] = mapped_column(Integer)
    m2: Mapped[float] = mapped_column(Numeric(8, 1))
    rooms: Mapped[int] = mapped_column(Integer)
    floor: Mapped[str] = mapped_column(String(80))
    description: Mapped[str | None] = mapped_column(Text)
    photo: Mapped[str] = mapped_column(String(4), default="p1", server_default="p1")  # placeholder gradient
    vidik: Mapped[int] = mapped_column(Integer, default=12, server_default="12")
    featured: Mapped[int | None] = mapped_column(Integer)  # position on the homepage, or empty
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    photos: Mapped[list["ListingPhoto"]] = relationship(
        back_populates="listing", order_by="ListingPhoto.position", cascade="all, delete-orphan")


class ListingPhoto(Base):
    __tablename__ = "listing_photos"

    id: Mapped[int] = mapped_column(primary_key=True)
    listing_id: Mapped[int] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"), index=True)
    position: Mapped[int] = mapped_column(Integer, default=0)
    data: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)
    content_type: Mapped[str] = mapped_column(String(50))
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    orig_width: Mapped[int] = mapped_column(Integer)
    orig_height: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    listing: Mapped[Listing] = relationship(back_populates="photos")
