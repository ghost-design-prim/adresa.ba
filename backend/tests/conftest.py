"""Test setup.

The rule tests (slots, passwords, safety) need nothing.
The API tests need an EMPTY PostgreSQL database; point TEST_DATABASE_URL at one, e.g.
    TEST_DATABASE_URL=postgresql+psycopg://adresa:adresa@localhost:5432/adresa_test pytest
Without it they are skipped. Never point it at your real database: the tests delete everything.
"""
import os

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")
if TEST_DATABASE_URL:
    os.environ["DATABASE_URL"] = TEST_DATABASE_URL
    os.environ["ADMIN_EMAIL"] = "admin@example.com"
    os.environ["ADMIN_PASSWORD"] = "admin-password-123"
    os.environ["SEED_DEMO"] = "true"

import pytest  # noqa: E402

ADMIN = ("admin@example.com", "admin-password-123")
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


def login(c, email, password):
    r = c.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="module")
def client():
    """The app on an empty test database (fresh for every test file), not signed in."""
    if not TEST_DATABASE_URL:
        pytest.skip("set TEST_DATABASE_URL to run the API tests")
    wipe_database()
    with make_client() as c:  # `with` runs the app's start-up (migrations, admin, demo listings)
        yield c


@pytest.fixture(scope="module")
def admin(client):
    from app.routers.auth import sign_in_limit

    sign_in_limit.reset()  # this module-wide sign-in runs before the per-test reset below
    with make_client() as c:
        login(c, *ADMIN)
        yield c


@pytest.fixture(autouse=True)
def _fresh_limits():
    """Every test starts with empty speed limits: all test calls come from the same pretend address."""
    if not TEST_DATABASE_URL:
        yield
        return
    from app.routers.auth import sign_in_limit
    from app.routers.leads import lead_limit
    from app.routers.viewings import booking_limit

    for limit in (sign_in_limit, lead_limit, booking_limit):
        limit.reset()
    yield
