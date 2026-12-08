import os
from pathlib import Path
from zoneinfo import ZoneInfo

BACKEND_DIR = Path(__file__).resolve().parents[2]

DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql+psycopg://adresa:adresa@localhost:5432/adresa")
SITE_ADDRESS = os.environ.get("SITE_ADDRESS", "localhost").strip()

# The admin account. It is created (or its password reset) at every start, so you can never lock yourself out.
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "").strip().lower()
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
ADMIN_NAME = os.environ.get("ADMIN_NAME", "Adresa Admin").strip()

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
