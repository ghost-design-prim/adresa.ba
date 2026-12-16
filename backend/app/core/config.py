import os
from pathlib import Path
from zoneinfo import ZoneInfo

BACKEND_DIR = Path(__file__).resolve().parents[2]



def sqlalchemy_url(url: str) -> str:
    """Hosts such as Railway give "postgresql://..." or "postgres://..."; SQLAlchemy needs the driver named."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    return url


DATABASE_URL = sqlalchemy_url(
    os.environ.get("DATABASE_URL", "").strip() or "postgresql+psycopg://adresa:adresa@localhost:5432/adresa"
)

# On Railway (any RAILWAY_* variable is set) the app is online even before SITE_ADDRESS is set,
# so the startup safety checks always run there.
ON_RAILWAY = any(key.startswith("RAILWAY_") for key in os.environ)
SITE_ADDRESS = (
    os.environ.get("SITE_ADDRESS", "").strip()
    or os.environ.get("RAILWAY_PUBLIC_DOMAIN", "").strip()
    or ("railway" if ON_RAILWAY else "localhost")
)

# Behind a proxy that sets the visitor's address in a header (Railway's edge sets X-Real-IP), name
# that header here so speed limits count per visitor. Leave empty when the backend is reachable directly.
CLIENT_IP_HEADER = os.environ.get("CLIENT_IP_HEADER", "").strip()

# Admin panel sign-in with Google. The client id and secret come from Google Cloud Console.
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "").strip()
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "").strip()
# The owner: always has full access to the admin panel and can't be changed or removed in the app.
OWNER_EMAIL = os.environ.get("OWNER_EMAIL", "").strip().lower()

SESSION_SECRET = os.environ.get("SESSION_SECRET", "")
SESSION_DAYS = int(os.environ.get("SESSION_DAYS", 30))
COOKIE_SECURE = os.environ.get("COOKIE_SECURE", "true").strip().lower() not in ("0", "false", "no", "off")

# Fill an empty database with the demo listings from the design.
SEED_DEMO = os.environ.get("SEED_DEMO", "true").strip().lower() not in ("0", "false", "no", "off")

TIMEZONE = ZoneInfo(os.environ.get("TZ_NAME", "Europe/Sarajevo"))

# Viewings ("razgledi")
VIEWING_MINUTES = 45
VIEWING_DAYS_AHEAD = 7          # today + the next 6 days are shown
MAX_ACTIVE_VIEWINGS = int(os.environ.get("MAX_ACTIVE_VIEWINGS", 3))
WEEKDAY_HOURS = (9, 19)
WEEKEND_HOURS = (10, 16)

MAX_PHOTO_BYTES = 25 * 1024 * 1024
MAX_PHOTOS_PER_LISTING = 40
