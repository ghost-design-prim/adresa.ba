"""Site account sign-in, and which addresses are open to whom."""
from fastapi.routing import APIRoute

from .conftest import login, make_client, needs_db, sign_in_staff

pytestmark = needs_db

# Addresses anyone may use. Everything else under /api needs a signed-in user or the admin.
PUBLIC = {
    ("GET", "/api/version"),
    ("GET", "/api/listings"), ("GET", "/api/listings/{listing_id}"), ("GET", "/api/photos/{photo_id}"),
    ("GET", "/api/viewings/slots"), ("POST", "/api/viewings"), ("POST", "/api/viewings/mine"),
    ("POST", "/api/viewings/{viewing_id}/cancel"), ("POST", "/api/leads"),
    ("GET", "/api/auth/me"), ("POST", "/api/auth/login"), ("POST", "/api/auth/register"), ("POST", "/api/auth/logout"),
    ("GET", "/api/admin/auth/config"), ("GET", "/api/admin/auth/me"), ("POST", "/api/admin/auth/logout"),
    ("GET", "/api/admin/auth/google/start"), ("GET", "/api/admin/auth/google/callback"),
}
SIGNED_IN = {
    ("GET", "/api/favorites"), ("POST", "/api/favorites"), ("DELETE", "/api/favorites"),
    ("DELETE", "/api/favorites/{listing_id}"),
}


def _routes():
    from app.main import app

    for r in app.routes:
        if isinstance(r, APIRoute) and r.path.startswith("/api"):
            for m in r.methods:
                yield m, r.path


def _url(path):
    return path.replace("{listing_id}", "1").replace("{photo_id}", "1").replace("{viewing_id}", "1") \
        .replace("{lead_id}", "1").replace("{block_id}", "1").replace("{staff_id}", "1")


def test_admin_routes_are_locked(client):
    """Walks every /api address: anything not listed as PUBLIC must refuse visitors (401). Anything not
    listed as SIGNED_IN is for the admin panel: a site account doesn't open it (401, it needs the Google
    staff sign-in), and the read-only admin role may only look, never change (403).
    A new route is locked or fails here."""
    with make_client() as anon, make_client() as user, make_client() as viewer:
        user.post("/api/auth/register", json={"name": "U", "email": "lock@example.com", "password": "lozinka123"})
        sign_in_staff(viewer, "viewer-lock@example.com", "admin")
        for method, path in _routes():
            if (method, path) in PUBLIC:
                continue
            r = anon.request(method, _url(path), json={})
            assert r.status_code == 401, (method, path, r.status_code)
            if (method, path) in SIGNED_IN:
                continue
            r = user.request(method, _url(path), json={})
            assert r.status_code == 401, (method, path, r.status_code)
            r = viewer.request(method, _url(path), json={})
            if method in ("GET", "HEAD"):
                assert r.status_code in (200, 404), (method, path, r.status_code)
            else:
                assert r.status_code == 403, (method, path, r.status_code)


def test_changes_need_the_app_header(client):
    with make_client(app_header=False) as c:
        for method, path in _routes():
            if method in ("GET", "HEAD"):
                continue
            r = c.request(method, _url(path), json={})
            assert r.status_code == 403, (method, path, r.status_code)


def test_register_login_logout(client):
    with make_client() as c:
        assert c.get("/api/auth/me").json() is None
        r = c.post("/api/auth/register", json={"name": "Amra", "email": "Amra@Example.com", "password": "lozinka123"})
        assert r.status_code == 201
        assert r.json()["email"] == "amra@example.com" and "role" not in r.json()
        assert c.get("/api/auth/me").json()["name"] == "Amra"
        assert c.post("/api/auth/logout").status_code == 204
        assert c.get("/api/auth/me").json() is None
        assert login(c, "amra@example.com", "lozinka123")["name"] == "Amra"


def test_register_rules(client):
    with make_client() as c:
        assert c.post("/api/auth/register", json={"name": "X", "email": "short@example.com", "password": "123"}).status_code == 422
        assert c.post("/api/auth/register", json={"name": "X", "email": "not-an-email", "password": "lozinka123"}).status_code == 422
        c.post("/api/auth/register", json={"name": "X", "email": "dup@example.com", "password": "lozinka123"})
        assert c.post("/api/auth/register", json={"name": "Y", "email": "dup@example.com", "password": "lozinka123"}).status_code == 409


def test_wrong_password(client):
    with make_client() as c:
        c.post("/api/auth/register", json={"name": "W", "email": "wrong@example.com", "password": "lozinka123"})
        r = c.post("/api/auth/login", json={"email": "wrong@example.com", "password": "nope"})
        assert r.status_code == 401 and r.json()["detail"] == "Pogrešan email ili lozinka."
        r = c.post("/api/auth/login", json={"email": "nobody@example.com", "password": "nope"})
        assert r.status_code == 401 and r.json()["detail"] == "Pogrešan email ili lozinka."


def test_forged_cookie_is_ignored(client):
    with make_client() as c:
        c.cookies.set("adresa_session", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.bad")
        assert c.get("/api/auth/me").json() is None
        assert c.get("/api/leads").status_code == 401


def test_too_many_sign_ins(client):
    with make_client() as c:
        codes = [c.post("/api/auth/login", json={"email": "x@example.com", "password": "y"}).status_code for _ in range(21)]
        assert codes[-1] == 429
