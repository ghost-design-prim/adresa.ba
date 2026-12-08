from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..core.config import MAX_PHOTOS_PER_LISTING
from ..models import Favorite, Listing, ListingPhoto
from ..models.listing import GRADIENTS
from ..schemas import ListingIn
from . import photos as photo_service
from .errors import Invalid, NotFound

_LOAD = selectinload(Listing.photos)


def get_listing(db: Session, listing_id: int) -> Listing:
    listing = db.get(Listing, listing_id, options=[_LOAD])
    if not listing:
        raise NotFound("Oglas nije pronađen.")
    return listing


def list_listings(db: Session, deal: str | None = None, mun: str | None = None, type: str | None = None,
                  min_price: int | None = None, max_price: int | None = None, sort: str | None = None,
                  q: str | None = None, ids: list[int] | None = None, featured: bool = False) -> list[Listing]:
    stmt = select(Listing).options(_LOAD)
    if deal:
        stmt = stmt.where(Listing.deal == deal)
    if mun:
        stmt = stmt.where(Listing.mun == mun)
    if type:
        stmt = stmt.where(Listing.type == type)
    if min_price is not None:
        stmt = stmt.where(Listing.price >= min_price)
    if max_price is not None:
        stmt = stmt.where(Listing.price < max_price)
    if ids is not None:
        stmt = stmt.where(Listing.id.in_(ids))
    if featured:
        stmt = stmt.where(Listing.featured.is_not(None))
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(Listing.addr.ilike(like) | Listing.floor.ilike(like) | Listing.description.ilike(like))
    order = {
        "price-asc": [Listing.price.asc()],
        "price-desc": [Listing.price.desc()],
        "m2-desc": [Listing.m2.desc()],
        "newest": [Listing.created_at.desc()],
    }.get(sort or "", [])
    if featured:
        order = [Listing.featured.asc()]
    stmt = stmt.order_by(*order, Listing.id.asc())
    return list(db.scalars(stmt).all())


def _apply(listing: Listing, data: ListingIn) -> None:
    fields = data.model_dump(exclude_unset=False)
    if fields.get("photo") is None:
        fields.pop("photo")
    for k, v in fields.items():
        setattr(listing, k, v)


def _refresh_vidik(listing: Listing) -> None:
    if listing.photos:
        listing.vidik = len(listing.photos)


def create_listing(db: Session, data: ListingIn) -> Listing:
    listing = Listing()
    _apply(listing, data)
    if not data.photo:
        count = db.scalar(select(func.count()).select_from(Listing)) or 0
        listing.photo = GRADIENTS[count % len(GRADIENTS)]
    db.add(listing)
    db.commit()
    return get_listing(db, listing.id)


def update_listing(db: Session, listing_id: int, data: ListingIn) -> Listing:
    listing = get_listing(db, listing_id)
    _apply(listing, data)
    db.commit()
    return get_listing(db, listing_id)


def delete_listing(db: Session, listing_id: int) -> None:
    db.delete(get_listing(db, listing_id))
    db.commit()


def add_photos(db: Session, listing_id: int, files: list[bytes]) -> Listing:
    listing = get_listing(db, listing_id)
    if len(listing.photos) + len(files) > MAX_PHOTOS_PER_LISTING:
        raise Invalid(f"Najviše {MAX_PHOTOS_PER_LISTING} fotografija po oglasu.")
    position = max((p.position for p in listing.photos), default=-1) + 1
    for content in files:
        data, ctype, (w, h), (ow, oh) = photo_service.process(content)
        listing.photos.append(ListingPhoto(position=position, data=data, content_type=ctype,
                                           width=w, height=h, orig_width=ow, orig_height=oh))
        position += 1
    _refresh_vidik(listing)
    db.commit()
    return get_listing(db, listing_id)


def delete_photo(db: Session, listing_id: int, photo_id: int) -> Listing:
    listing = get_listing(db, listing_id)
    photo = next((p for p in listing.photos if p.id == photo_id), None)
    if not photo:
        raise NotFound("Fotografija nije pronađena.")
    listing.photos.remove(photo)
    _refresh_vidik(listing)
    db.commit()
    return get_listing(db, listing_id)


def order_photos(db: Session, listing_id: int, ids: list[int]) -> Listing:
    listing = get_listing(db, listing_id)
    by_id = {p.id: p for p in listing.photos}
    if sorted(ids) != sorted(by_id):
        raise Invalid("Redoslijed mora sadržavati sve fotografije oglasa.")
    for position, pid in enumerate(ids):
        by_id[pid].position = position
    db.commit()
    db.expire(listing)
    return get_listing(db, listing_id)


def get_photo(db: Session, photo_id: int) -> ListingPhoto:
    photo = db.get(ListingPhoto, photo_id)
    if not photo:
        raise NotFound("Fotografija nije pronađena.")
    return photo


# ---- favorites ----

def favorite_ids(db: Session, user_id: int) -> list[int]:
    stmt = select(Favorite.listing_id).where(Favorite.user_id == user_id).order_by(Favorite.created_at.desc())
    return list(db.scalars(stmt).all())


def favorites(db: Session, user_id: int) -> list[Listing]:
    ids = favorite_ids(db, user_id)
    found = {l.id: l for l in list_listings(db, ids=ids)}
    return [found[i] for i in ids if i in found]


def add_favorites(db: Session, user_id: int, listing_ids: list[int]) -> None:
    have = set(favorite_ids(db, user_id))
    existing = set(db.scalars(select(Listing.id).where(Listing.id.in_(listing_ids))).all())
    for lid in listing_ids:
        if lid in existing and lid not in have:
            db.add(Favorite(user_id=user_id, listing_id=lid))
            have.add(lid)
    db.commit()


def remove_favorite(db: Session, user_id: int, listing_id: int | None = None) -> None:
    stmt = select(Favorite).where(Favorite.user_id == user_id)
    if listing_id is not None:
        stmt = stmt.where(Favorite.listing_id == listing_id)
    for fav in db.scalars(stmt).all():
        db.delete(fav)
    db.commit()
