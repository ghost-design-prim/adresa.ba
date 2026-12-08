from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..core.auth import admin_only
from ..core.config import MAX_PHOTO_BYTES
from ..core.database import get_db
from ..schemas import ListingIn, ListingOut, PhotoOrderIn
from ..services import listings as service
from ..services.errors import Invalid
from ..services.uploads import read_upload

router = APIRouter(prefix="/api", tags=["listings"])
ADMIN = [Depends(admin_only)]


def _ids(raw: str | None) -> list[int] | None:
    if raw is None:
        return None
    try:
        return [int(x) for x in raw.split(",") if x.strip()][:200]
    except ValueError:
        raise Invalid("ids must be numbers")


# ---- public ----

@router.get("/listings", response_model=list[ListingOut])
def list_listings(deal: str | None = None, mun: str | None = None, type: str | None = None,
                  min_price: int | None = Query(None, ge=0), max_price: int | None = Query(None, ge=0),
                  sort: str | None = None, q: str | None = Query(None, max_length=200),
                  ids: str | None = Query(None, max_length=2000), featured: bool = False,
                  db: Session = Depends(get_db)):
    return service.list_listings(db, deal, mun, type, min_price, max_price, sort, q, _ids(ids), featured)


@router.get("/listings/{listing_id}", response_model=ListingOut)
def get_listing(listing_id: int, db: Session = Depends(get_db)):
    return service.get_listing(db, listing_id)


@router.get("/photos/{photo_id}")
def get_photo(photo_id: int, db: Session = Depends(get_db)):
    photo = service.get_photo(db, photo_id)
    # A photo never changes (a new upload gets a new id), so browsers may keep it for a long time.
    return Response(photo.data, media_type=photo.content_type,
                    headers={"Cache-Control": "public, max-age=31536000, immutable"})


# ---- admin ----

@router.post("/listings", response_model=ListingOut, status_code=201, dependencies=ADMIN)
def create_listing(data: ListingIn, db: Session = Depends(get_db)):
    return service.create_listing(db, data)


@router.put("/listings/{listing_id}", response_model=ListingOut, dependencies=ADMIN)
def update_listing(listing_id: int, data: ListingIn, db: Session = Depends(get_db)):
    return service.update_listing(db, listing_id, data)


@router.delete("/listings/{listing_id}", status_code=204, dependencies=ADMIN)
def delete_listing(listing_id: int, db: Session = Depends(get_db)):
    service.delete_listing(db, listing_id)


@router.post("/listings/{listing_id}/photos", response_model=ListingOut, dependencies=ADMIN)
async def upload_photos(listing_id: int, files: list[UploadFile] = File(...), db: Session = Depends(get_db)):
    contents = [await read_upload(f, MAX_PHOTO_BYTES, "Fotografija je prevelika (najviše 25 MB).") for f in files]
    return await run_in_threadpool(service.add_photos, db, listing_id, contents)


@router.put("/listings/{listing_id}/photos/order", response_model=ListingOut, dependencies=ADMIN)
def order_photos(listing_id: int, data: PhotoOrderIn, db: Session = Depends(get_db)):
    return service.order_photos(db, listing_id, data.ids)


@router.delete("/listings/{listing_id}/photos/{photo_id}", response_model=ListingOut, dependencies=ADMIN)
def delete_photo(listing_id: int, photo_id: int, db: Session = Depends(get_db)):
    return service.delete_photo(db, listing_id, photo_id)
