from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy import text

from .core.auth import ensure_owner, load_secret, require_app_header
from .core.config import DATABASE_URL, SEED_DEMO, SITE_ADDRESS
from .core.database import SessionLocal, engine
from .core.migrations import upgrade_database
from .core.ratelimit import prune_rate_hits
from .core.safety import check_setup
from .core.web import add_security_headers
from .routers import admin_auth, auth, favorites, leads, listings, staff, viewings
from .services.errors import ServiceError
from .services.seed import seed_demo
from .services.viewings import prune_old_blocks
from .version import __version__


STARTUP_LOCK = 7_001_002  # any fixed number, the same in every replica


@asynccontextmanager
async def lifespan(app: FastAPI):
    check_setup(DATABASE_URL, SITE_ADDRESS)
    # Several replicas may start at once: one at a time migrates, sets up the owner, the signing
    # secret and the demo listings; the others wait, then find it all done.
    with engine.connect() as lock:
        lock.execute(text("SELECT pg_advisory_lock(:k)"), {"k": STARTUP_LOCK})
        try:
            upgrade_database()
            with SessionLocal() as db:
                load_secret(db)
                ensure_owner(db)
                if SEED_DEMO:
                    seed_demo(db)
                prune_old_blocks(db)
            prune_rate_hits()
        finally:
            lock.execute(text("SELECT pg_advisory_unlock(:k)"), {"k": STARTUP_LOCK})
            lock.commit()
    yield


app = FastAPI(title="Adresa", version=__version__, lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


add_security_headers(app, SITE_ADDRESS)


@app.exception_handler(ServiceError)
def service_error(request: Request, exc: ServiceError):
    return JSONResponse({"detail": exc.message}, status_code=exc.status_code)


@app.get("/healthz")
def healthz():
    return {"ok": True}


@app.get("/api/version")
def version():
    return {"version": __version__}


# Every change needs the X-Requested-With header (CSRF protection). Which addresses need
# sign-in or the admin panel is declared on each route (see routers/ and tests/test_auth.py).
for module in (auth, admin_auth, staff, listings, favorites, leads, viewings):
    app.include_router(module.router, dependencies=[Depends(require_app_header)])

