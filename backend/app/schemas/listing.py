from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from ..models.listing import GRADIENTS, MUNICIPALITIES


class ListingIn(BaseModel):
    addr: str = Field(min_length=1, max_length=200)
    deal: Literal["prodaja", "najam"] = "prodaja"
    type: Literal["stan", "kuca", "poslovni"] = "stan"
    mun: str
    price: int = Field(gt=0, lt=1_000_000_000)
    m2: float = Field(gt=0, lt=1_000_000)
    rooms: int = Field(gt=0, le=1000)
    floor: str = Field(min_length=1, max_length=80)
    description: str | None = Field(default=None, max_length=20_000)
    photo: str | None = None
    featured: int | None = Field(default=None, ge=0, le=1000)

    @field_validator("mun")
    @classmethod
    def known_municipality(cls, v: str) -> str:
        if v not in MUNICIPALITIES:
            raise ValueError("nepoznata opština")
        return v

    @field_validator("photo")
    @classmethod
    def known_gradient(cls, v: str | None) -> str | None:
        if v is not None and v not in GRADIENTS:
            raise ValueError("nepoznata boja")
        return v

    @field_validator("addr", "floor")
    @classmethod
    def strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("ne smije biti prazno")
        return v


class PhotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    width: int
    height: int
    orig_width: int
    orig_height: int


class ListingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    addr: str
    deal: str
    type: str
    mun: str
    price: int
    m2: float
    rooms: int
    floor: str
    description: str | None
    photo: str
    vidik: int
    featured: int | None
    photos: list[PhotoOut]
    created_at: datetime | None = None
    updated_at: datetime | None = None


class PhotoOrderIn(BaseModel):
    ids: list[int] = Field(max_length=1000)
