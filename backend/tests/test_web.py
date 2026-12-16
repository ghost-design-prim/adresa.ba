import importlib
import threading

from fastapi import FastAPI, Request
from fastapi.testclient import TestClient

from app.core.config import sqlalchemy_url
from app.core.web import add_security_headers

from .conftest import needs_db


def test_database_url_from_hosts():
    assert sqlalchemy_url("postgresql://u:p@h:5432/db") == "postgresql+psycopg://u:p@h:5432/db"
    assert sqlalchemy_url("postgres://u:p@h/db") == "postgresql+psycopg://u:p@h/db"
    assert sqlalchemy_url("postgresql+psycopg://u:p@h/db") == "postgresql+psycopg://u:p@h/db"


def test_railway_counts_as_online(monkeypatch):
    from app.core import config
    monkeypatch.delenv("SITE_ADDRESS", raising=False)
    monkeypatch.setenv("RAILWAY_ENVIRONMENT_NAME", "production")
    try:
        assert importlib.reload(config).SITE_ADDRESS == "railway"
        monkeypatch.setenv("RAILWAY_PUBLIC_DOMAIN", "adresa.up.railway.app")
        assert importlib.reload(config).SITE_ADDRESS == "adresa.up.railway.app"
    finally:
        monkeypatch.undo()
        importlib.reload(config)


def headers_for(site):
    app = FastAPI()
    add_security_headers(app, site)

    @app.get("/x")
    def x():
        return {}

    return TestClient(app).get("/x").headers


def test_security_headers():
    h = headers_for("adresa.ba")
    assert "frame-ancestors 'none'" in h["content-security-policy"]
    assert h["x-frame-options"] == "DENY"
    assert h["strict-transport-security"] == "max-age=31536000"
    assert "strict-transport-security" not in headers_for("localhost")


def test_client_ip_header(monkeypatch):
    from app.core import ratelimit
    app = FastAPI()

    @app.get("/ip")
    def ip(request: Request):
        return ratelimit.client_ip(request)

    c = TestClient(app)
    monkeypatch.setattr(ratelimit, "CLIENT_IP_HEADER", "")
    assert c.get("/ip", headers={"X-Real-IP": "1.2.3.4"}).json() == "testclient"
    monkeypatch.setattr(ratelimit, "CLIENT_IP_HEADER", "X-Real-IP")
    assert c.get("/ip", headers={"X-Real-IP": "1.2.3.4"}).json() == "1.2.3.4"
    assert c.get("/ip").json() == "testclient"


@needs_db
def test_limit_is_shared_and_holds_under_parallel_calls(client):
    """The count lives in the database, so two limit objects (two replicas) share it, and parallel
    calls can't get past it."""
    from app.core.ratelimit import RateLimit
    a, b = RateLimit("test", 5, 60), RateLimit("test", 5, 60)
    a.reset()
    results = []
    threads = [threading.Thread(target=lambda i=i: results.append((a if i % 2 else b).allow("9.9.9.9")))
               for i in range(12)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert results.count(True) == 5
    assert a.allow("8.8.8.8")  # other visitors are not affected
    a.reset()


@needs_db
def test_replicas_starting_together(client):
    """Four app start-ups at the same moment (like four replicas): all succeed, one admin, one secret."""
    from sqlalchemy import func, select

    from app.core.database import SessionLocal
    from app.models import AppSetting, Staff

    from .conftest import make_client, wipe_database
    wipe_database()
    errors = []

    def start():
        try:
            with make_client() as c:
                assert c.get("/healthz").status_code == 200
        except Exception as e:  # noqa: BLE001
            errors.append(e)

    threads = [threading.Thread(target=start) for _ in range(4)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert errors == []
    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Staff).where(Staff.role == "owner")) == 1
        assert db.scalar(select(func.count()).select_from(AppSetting).where(AppSetting.key == "session_secret")) == 1
