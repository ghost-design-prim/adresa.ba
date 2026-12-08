from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse

from .core.auth import ensure_admin, load_secret, require_app_header
from .core.config import ADMIN_PASSWORD, DATABASE_URL, SEED_DEMO, SITE_ADDRESS, STATIC_DIR
from .core.database import SessionLocal
from .core.migrations import upgrade_database
from .core.safety import check_setup
from .core.web import add_security_headers, serve_frontend
from .routers import auth, favorites, leads, listings, viewings
from .services.errors import ServiceError
from .services.seed import seed_demo
from .services.viewings import prune_old_blocks
from .version import __version__


@asynccontextmanager
async def lifespan(app: FastAPI):
    check_setup(DATABASE_URL, SITE_ADDRESS, ADMIN_PASSWORD)
    upgrade_database()
    with SessionLocal() as db:
        load_secret(db)
        ensure_admin(db)
        if SEED_DEMO:
            seed_demo(db)
        prune_old_blocks(db)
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
# sign-in or the admin role is declared on each route (see routers/ and tests/test_auth.py).
for module in (auth, listings, favorites, leads, viewings):
    app.include_router(module.router, dependencies=[Depends(require_app_header)])

# The single-image (Railway) build serves the React app too. Registered last, so /api and /healthz win.
if STATIC_DIR:
    serve_frontend(app, STATIC_DIR)
