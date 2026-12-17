"""Test setup.

The rule tests (slots, safety, Google tokens) need nothing.
The API tests need an EMPTY PostgreSQL database; point TEST_DATABASE_URL at one, e.g.
    TEST_DATABASE_URL=postgresql+psycopg://adresa:adresa@localhost:5432/adresa_test pytest
Without it they are skipped. Never point it at your real database: the tests delete everything.
"""
import os

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")
if TEST_DATABASE_URL:
    os.environ["DATABASE_URL"] = TEST_DATABASE_URL
    os.environ["OWNER_EMAIL"] = "owner@example.com"
    os.environ["SEED_DEMO"] = "true"

import pytest  # noqa: E402

OWNER_EMAIL = "owner@example.com"
needs_db = pytest.mark.skipif(not TEST_DATABASE_URL, reason="set TEST_DATABASE_URL to run the API tests")


def wipe_database():
    from sqlalchemy import text

    from app.core.database import engine

    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))


def make_client(app_header=True):
    """A pretend browser on https:// (the session cookie is Secure). It sends X-Requested-With like the
    real frontend does (lib/api.js), unless app_header=False."""
    from fastapi.testclient import TestClient

    from app.main import app

    headers = {"X-Requested-With": "adresa-test"} if app_header else {}
    return TestClient(app, base_url="https://testserver", headers=headers)


def sign_in(c, email, name=None):
    """Sign the pretend browser in as the account with `email` (what a Google sign-in ends with),
    making the account if it doesn't exist yet."""
    from sqlalchemy import select

    from app.core.auth import SESSION_COOKIE, sign
    from app.core.database import SessionLocal
    from app.models import User

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            user = User(email=email, name=name or email.split("@")[0])
            db.add(user)
            db.commit()
        token = sign({"typ": "session", "sub": str(user.id), "gen": user.session_gen}, minutes=60)
    c.cookies.set(SESSION_COOKIE, token)
    return c


def sign_in_staff(c, email, role=None):
    """Sign in as `email`; with a role, the address is put on the admin panel's staff list first."""
    from sqlalchemy import select

    from app.core.database import SessionLocal
    from app.models import Staff

    if role:
        with SessionLocal() as db:
            if db.scalar(select(Staff).where(Staff.email == email)) is None:
                db.add(Staff(email=email, role=role))
                db.commit()
    return sign_in(c, email)


@pytest.fixture(scope="module")
def client():
    """The app on an empty test database (fresh for every test file), not signed in."""
    if not TEST_DATABASE_URL:
        pytest.skip("set TEST_DATABASE_URL to run the API tests")
    wipe_database()
    with make_client() as c:  # `with` runs the app's start-up (migrations, owner, demo listings)
        yield c


@pytest.fixture(scope="module")
def admin(client):
    """Signed in to the admin panel as the owner (OWNER_EMAIL)."""
    with make_client() as c:
        yield sign_in_staff(c, OWNER_EMAIL)


@pytest.fixture(autouse=True)
def _fresh_limits():
    """Every test starts with empty speed limits: all test calls come from the same pretend address."""
    if not TEST_DATABASE_URL:
        yield
        return
    from app.routers.auth import google_limit
    from app.routers.leads import lead_limit
    from app.routers.viewings import booking_limit

    for limit in (google_limit, lead_limit, booking_limit):
        limit.reset()
    yield
