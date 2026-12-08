import importlib

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import sqlalchemy_url
from app.core.web import add_security_headers, serve_frontend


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


def make_site(tmp_path, site="adresa.ba"):
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<html>app</html>")
    (tmp_path / "assets" / "app.js").write_text("console.log(1)")
    (tmp_path.parent / "secret.txt").write_text("no")
    app = FastAPI()
    add_security_headers(app, site)

    @app.get("/api/thing")
    def thing():
        return {"ok": True}

    serve_frontend(app, str(tmp_path))
    return TestClient(app)


def test_serves_app_pages_and_assets(tmp_path):
    c = make_site(tmp_path)
    r = c.get("/oglas/5")
    assert r.status_code == 200 and "app" in r.text and r.headers["cache-control"] == "no-cache"
    r = c.get("/assets/app.js")
    assert r.status_code == 200 and "immutable" in r.headers["cache-control"]
    assert c.get("/api/thing").json() == {"ok": True}
    assert c.get("/api/missing").status_code == 404
    assert "no" != c.get("/../secret.txt").text
    assert c.get("/%2e%2e/secret.txt").text != "no"


def test_security_headers(tmp_path):
    r = make_site(tmp_path).get("/")
    assert "frame-ancestors 'none'" in r.headers["content-security-policy"]
    assert r.headers["x-frame-options"] == "DENY"
    assert r.headers["strict-transport-security"] == "max-age=31536000"
    (tmp_path / "x").mkdir()
    local = make_site(tmp_path / "x", "localhost")
    assert "strict-transport-security" not in local.get("/").headers
