from pydantic import BaseModel, Field


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    phone: str | None = None
    picture: str | None = None  # Google profile photo
    role: str | None = None  # owner / super_admin / admin when on the admin panel's staff list


class PhoneIn(BaseModel):
    phone: str | None = Field(default=None, max_length=50)  # empty or null removes it
