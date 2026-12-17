from pydantic import BaseModel


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    role: str | None = None  # owner / super_admin / admin when on the admin panel's staff list
