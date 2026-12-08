from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from .common import LocalTime


class ViewingIn(BaseModel):
    listing_id: int
    starts_at: datetime
    name: str = Field(min_length=1, max_length=200)
    phone: str = Field(min_length=6, max_length=50)


class ViewingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    starts_at: LocalTime
    listing_id: int | None
    listing_addr: str
    name: str
    phone: str


class ViewingCreated(ViewingOut):
    token: str


class MyViewingsIn(BaseModel):
    tokens: list[str] = Field(default_factory=list, max_length=50)


class ViewingCancelIn(BaseModel):
    token: str | None = Field(default=None, max_length=64)


class SlotDay(BaseModel):
    date: date
    slots: list[LocalTime]


class SlotsOut(BaseModel):
    today: date
    next_free: LocalTime | None
    days: list[SlotDay]


class BlockIn(BaseModel):
    day: date
    all_day: bool = False
    starts_at: list[datetime] = Field(default_factory=list, max_length=50)


class BlockOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    day: date
    all_day: bool
    starts_at: LocalTime | None
