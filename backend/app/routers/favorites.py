from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..core.auth import current_user
from ..core.database import get_db
from ..models import User
from ..schemas import ListingOut
from ..services import listings as service

router = APIRouter(prefix="/api/favorites", tags=["favorites"])


class FavoriteIds(BaseModel):
    ids: list[int] = Field(max_length=500)


@router.get("", response_model=list[ListingOut])
def list_favorites(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return service.favorites(db, user.id)


@router.post("", status_code=204)
def add_favorites(data: FavoriteIds, user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Adds one or more listings. The frontend also uses this to bring a visitor's saved
    listings into their account when they sign in."""
    service.add_favorites(db, user.id, data.ids)


@router.delete("/{listing_id}", status_code=204)
def remove_favorite(listing_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    service.remove_favorite(db, user.id, listing_id)


@router.delete("", status_code=204)
def clear_favorites(user: User = Depends(current_user), db: Session = Depends(get_db)):
    service.remove_favorite(db, user.id)
