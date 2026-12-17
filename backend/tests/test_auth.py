"""Google sign-in for everyone (with Google faked), accounts, and which addresses are open to whom."""
from urllib.parse import parse_qs, urlsplit

import pytest

from .conftest import OWNER_EMAIL, make_client, needs_db, sign_in, sign_in_staff

pytestmark = needs_db

# Addresses anyone may use. Everything else under /api needs a signed-in user or the admin panel.
PUBLIC = {
    ("GET", "/api/version"),
    ("GET", "/api/listings"), ("GET", "/api/listings/{listing_id}"), ("GET", "/api/photos/{photo_id}"),
    ("GET", "/api/viewings/slots"), ("POST", "/api/viewings/mine"),
    ("POST", "/api/viewings/{viewing_id}/cancel"),
    ("GET", "/api/auth/config"), ("GET", "/api/auth/me"), ("POST", "/api/auth/logout"),
    ("GET", "/api/auth/google/start"), ("GET", "/api/auth/google/callback"),
    ("GET", "/api/admin/auth/me"),
}
SIGNED_IN = {
    ("GET", "/api/favorites"), ("POST", "/api/favorites"), ("DELETE", "/api/favorites"),
    ("DELETE", "/api/favorites/{listing_id}"),
    ("POST", "/api/leads"), ("POST", "/api/viewings"), ("PUT", "/api/auth/phone"),  # the forms need an account
}


def _routes():
    """Every /api address, read from the OpenAPI schema: newer FastAPI versions keep included routers
    as wrappers in app.routes, so walking app.routes alone finds almost nothing."""
    from app.main import app

    paths = app.openapi()["paths"]
    assert len(paths) > 20  # the walk must really see the routers
    for path, ops in paths.items():
        if path.startswith("/api"):
            for m in ops:
                yield m.upper(), path


def _url(path):
    return path.replace("{listing_id}", "1").replace("{photo_id}", "1").replace("{viewing_id}", "1") \
        .replace("{lead_id}", "1").replace("{block_id}", "1").replace("{staff_id}", "1")


def test_admin_routes_are_locked(client):
    """Walks every /api address: anything not listed as PUBLIC must refuse visitors (401). Anything not
    listed as SIGNED_IN is for the admin panel: a signed-in account that isn't on the staff list is
    refused (403), and the read-only admin role may only look, never change (403).
    A new route is locked or fails here."""
    with make_client() as anon, make_client() as user, make_client() as viewer:
        sign_in(user, "lock@example.com")
        sign_in_staff(viewer, "viewer-lock@example.com", "admin")
        for method, path in _routes():
            if (method, path) in PUBLIC:
                continue
            r = anon.request(method, _url(path), json={})
            assert r.status_code == 401, (method, path, r.status_code)
            if (method, path) in SIGNED_IN:
                continue
            r = user.request(method, _url(path), json={})
            assert r.status_code == 403, (method, path, r.status_code)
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


def test_password_sign_in_is_gone(client):
    with make_client() as c:
        assert c.post("/api/auth/login", json={"email": "a@example.com", "password": "x"}).status_code in (404, 405)
        assert c.post("/api/auth/register", json={"name": "A", "email": "a@example.com", "password": "x"}).status_code in (404, 405)


def test_forged_cookie_is_ignored(client):
    with make_client() as c:
        c.cookies.set("adresa_session", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.bad")
        assert c.get("/api/auth/me").json() is None
        assert c.get("/api/leads").status_code == 401


def test_me_shows_the_admin_role(client):
    with make_client() as c:
        sign_in(c, "plain@example.com")
        assert c.get("/api/auth/me").json()["role"] is None
        sign_in(c, OWNER_EMAIL)
        assert c.get("/api/auth/me").json()["role"] == "owner"


# ---- the Google round trip, with Google itself faked ----

@pytest.fixture
def fake_google(monkeypatch):
    from app.core import google

    who = {"sub": "g-1", "email": "amra@gmail.com", "name": "Amra Google"}
    monkeypatch.setattr(google, "enabled", lambda: True)
    monkeypatch.setattr(google, "exchange_code", lambda code, verifier, uri: "id-token")
    monkeypatch.setattr(google, "verify_id_token", lambda token, nonce: dict(who))
    return who


def _round_trip(c, state=None, next=None):
    r = c.get("/api/auth/google/start", params={"next": next} if next else {}, follow_redirects=False)
    assert r.status_code == 303
    q = parse_qs(urlsplit(r.headers["location"]).query)
    assert q["code_challenge_method"] == ["S256"]
    assert q["redirect_uri"] == ["https://testserver/api/auth/google/callback"]
    return c.get("/api/auth/google/callback", params={"code": "c", "state": state or q["state"][0]},
                 follow_redirects=False)


def test_google_sign_in_makes_an_account(client, fake_google):
    with make_client() as c:
        r = _round_trip(c)
        assert r.headers["location"] == "/"
        me = c.get("/api/auth/me").json()
        assert me["email"] == "amra@gmail.com" and me["name"] == "Amra Google" and me["role"] is None
        assert c.get("/api/favorites").status_code == 200
        assert c.get("/api/leads").status_code == 403  # signed in, but not on the staff list
        assert c.get("/api/admin/auth/me").json() is None
        assert c.post("/api/auth/logout").status_code == 204
        assert c.get("/api/auth/me").json() is None
    with make_client() as c:  # the same Google account again: the same account, not a new one
        _round_trip(c)
        assert c.get("/api/auth/me").json()["id"] == me["id"]


def test_google_sign_in_goes_back_where_it_started(client, fake_google):
    with make_client() as c:
        assert _round_trip(c, next="/oglas/3").headers["location"] == "/oglas/3"
    for evil in ("//evil.example.com", "https://evil.example.com", "/\\evil.example.com"):
        with make_client() as c:
            assert _round_trip(c, next=evil).headers["location"] == "/"


def test_staff_signs_in_like_everyone(client, fake_google):
    fake_google.update(sub="g-owner", email=OWNER_EMAIL, name="The Owner")
    with make_client() as c:
        assert _round_trip(c, next="/admin").headers["location"] == "/admin"
        me = c.get("/api/admin/auth/me").json()
        assert me["role"] == "owner" and me["name"] == "The Owner" and me["last_login_at"]
        assert c.get("/api/leads").status_code == 200


def test_existing_account_with_the_same_email_is_linked(client, fake_google):
    """An account that already has this (Google-verified) email is tied to the Google account."""
    with make_client() as c:
        old = sign_in(c, "linked@example.com").get("/api/auth/me").json()
    fake_google.update(sub="g-linked", email="Linked@Example.com")
    with make_client() as c:
        _round_trip(c)
        assert c.get("/api/auth/me").json()["id"] == old["id"]


def test_email_tied_to_another_google_account_is_refused(client, fake_google):
    fake_google.update(sub="g-first", email="taken@example.com")
    with make_client() as c:
        _round_trip(c)
    fake_google.update(sub="g-second")
    with make_client() as c:
        assert _round_trip(c).headers["location"] == "/prijava?error=email_taken"
        assert c.get("/api/auth/me").json() is None


def test_google_email_change_is_followed(client, fake_google):
    fake_google.update(sub="g-mover", email="old-address@example.com")
    with make_client() as c:
        _round_trip(c)
        first = c.get("/api/auth/me").json()
    fake_google.update(email="new-address@example.com")
    with make_client() as c:
        _round_trip(c)
        me = c.get("/api/auth/me").json()
        assert me["id"] == first["id"] and me["email"] == "new-address@example.com"


def test_google_sign_in_with_wrong_state(client, fake_google):
    with make_client() as c:
        r = _round_trip(c, state="forged")
        assert r.headers["location"] == "/prijava?error=expired"
        assert c.get("/api/auth/me").json() is None


def test_google_refusal_is_shown(client, monkeypatch, fake_google):
    from app.core import google

    def refuse(token, nonce):
        raise google.GoogleError("Google has not verified this email address")

    monkeypatch.setattr(google, "verify_id_token", refuse)
    with make_client() as c:
        assert _round_trip(c).headers["location"] == "/prijava?error=google"


def test_google_off_without_keys(client):
    with make_client() as c:
        assert c.get("/api/auth/config").json()["google"] is False
        r = c.get("/api/auth/google/start", follow_redirects=False)
        assert r.headers["location"] == "/prijava?error=google_off"


def test_too_many_sign_ins(client, fake_google):
    with make_client() as c:
        codes = [c.get("/api/auth/google/start", follow_redirects=False).headers["location"] for _ in range(31)]
        assert codes[-1] == "/prijava?error=too_many"


def test_account_phone(client):
    from .conftest import make_client, sign_in

    with make_client() as c:
        assert c.put("/api/auth/phone", json={"phone": "061 222 333"}).status_code == 401
        sign_in(c, "phone@example.com", "Tel")
        assert c.get("/api/auth/me").json()["phone"] is None
        r = c.put("/api/auth/phone", json={"phone": " +387 61 222 333 "})
        assert r.status_code == 200 and r.json()["phone"] == "+387 61 222 333"
        assert c.get("/api/auth/me").json()["phone"] == "+387 61 222 333"
        assert c.put("/api/auth/phone", json={"phone": "12"}).status_code == 400
        assert c.put("/api/auth/phone", json={"phone": ""}).json()["phone"] is None


def test_google_picture_is_kept_only_from_google():
    from app.routers.auth import google_picture

    assert google_picture("https://lh3.googleusercontent.com/a/abc=s96-c") == "https://lh3.googleusercontent.com/a/abc=s96-c"
    for bad in [None, "", 42, "http://lh3.googleusercontent.com/a/x", "https://evil.example/a.png",
                "https://googleusercontent.com.evil.example/a", "javascript:alert(1)", "https://lh3.googleusercontent.com/" + "a" * 1000]:
        assert google_picture(bad) is None


def test_google_sign_in_keeps_the_profile_photo(client, fake_google):
    fake_google["picture"] = "https://lh3.googleusercontent.com/a/amra=s96-c"
    with make_client() as c:
        _round_trip(c)
        assert c.get("/api/auth/me").json()["picture"] == fake_google["picture"]
    del fake_google["picture"]  # the photo was removed on Google: the next sign-in forgets it
    with make_client() as c:
        _round_trip(c)
        assert c.get("/api/auth/me").json()["picture"] is None
