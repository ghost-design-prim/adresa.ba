from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .common import LocalTime


class LeadIn(BaseModel):
    source: Literal["Kontakt", "Prodaj", "Oglas"]
    listing_id: int | None = None
    name: str = Field(min_length=1, max_length=200)
    # The email always comes from the signed-in account, never from the form.
    phone: str = Field(min_length=6, max_length=50)
    info: str = Field(min_length=1, max_length=5000)


class LeadPatch(BaseModel):
    done: bool


class LeadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    source: str
    listing_id: int | None
    listing_addr: str | None
    name: str
    contact: str
    info: str
    done: bool
    created_at: LocalTime
