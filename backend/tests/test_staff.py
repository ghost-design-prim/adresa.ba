"""The admin panel's people and roles, and the Google sign-in flow (with Google faked)."""
from urllib.parse import parse_qs, urlsplit

import pytest

from .conftest import OWNER_EMAIL, make_client, needs_db, sign_in_staff

pytestmark = needs_db

NEW = {"addr": "Test 1", "deal": "prodaja", "type": "stan", "mun": "centar", "price": 100000,
       "m2": 50, "rooms": 2, "floor": "1. sprat"}


def _id(admin, email):
    return next(p["id"] for p in admin.get("/api/admin/staff").json() if p["email"] == email)


def test_owner_is_on_the_list(admin):
    me = admin.get("/api/admin/auth/me").json()
    assert me["email"] == OWNER_EMAIL and me["role"] == "owner" and me["owner"] and me["can_change"]
    people = admin.get("/api/admin/staff").json()
    assert people[0]["email"] == OWNER_EMAIL


def test_not_signed_in(client):
    with make_client() as c:
        assert c.get("/api/admin/auth/me").json() is None
        assert c.get("/api/leads").status_code == 401


def test_owner_adds_people_with_roles(admin):
    r = admin.post("/api/admin/staff", json={"email": " Ana@Example.com ", "role": "admin"})
    assert r.status_code == 201 and r.json()["email"] == "ana@example.com" and not r.json()["can_change"]
    assert admin.post("/api/admin/staff", json={"email": "ana@example.com", "role": "admin"}).status_code == 409
    assert admin.post("/api/admin/staff", json={"email": "x@example.com", "role": "owner"}).status_code == 422
    assert admin.post("/api/admin/staff", json={"email": "not-an-email", "role": "admin"}).status_code == 422
    r = admin.put(f"/api/admin/staff/{_id(admin, 'ana@example.com')}", json={"role": "super_admin"})
    assert r.json()["role"] == "super_admin" and r.json()["can_change"]


def test_admin_role_only_looks(admin):
    admin.post("/api/admin/staff", json={"email": "viewer@example.com", "role": "admin"})
    with make_client() as c:
        sign_in_staff(c, "viewer@example.com")
        assert c.get("/api/admin/auth/me").json()["can_change"] is False
        for path in ("/api/leads", "/api/admin/viewings", "/api/admin/blocks", "/api/admin/free-slots", "/api/admin/staff"):
            assert c.get(path).status_code == 200, path
        assert c.post("/api/listings", json=NEW).status_code == 403
        assert c.delete("/api/listings/1").status_code == 403
        assert c.post("/api/admin/staff", json={"email": "y@example.com", "role": "admin"}).status_code == 403
        assert c.delete(f"/api/admin/staff/{_id(admin, 'viewer@example.com')}").status_code == 403


def test_super_admin_does_what_the_owner_does(admin):
    admin.post("/api/admin/staff", json={"email": "super@example.com", "role": "super_admin"})
    with make_client() as c:
        sign_in_staff(c, "super@example.com")
        r = c.post("/api/listings", json=NEW)
        assert r.status_code == 201
        assert c.delete(f"/api/listings/{r.json()['id']}").status_code == 204
        r = c.post("/api/admin/staff", json={"email": "other-super@example.com", "role": "super_admin"})
        assert r.status_code == 201
        assert c.put(f"/api/admin/staff/{r.json()['id']}", json={"role": "admin"}).status_code == 200
        assert c.delete(f"/api/admin/staff/{r.json()['id']}").status_code == 204


def test_owner_and_self_are_protected(admin):
    admin.post("/api/admin/staff", json={"email": "super2@example.com", "role": "super_admin"})
    owner_id = _id(admin, OWNER_EMAIL)
    with make_client() as c:
        sign_in_staff(c, "super2@example.com")
        assert c.put(f"/api/admin/staff/{owner_id}", json={"role": "admin"}).status_code == 409
        assert c.delete(f"/api/admin/staff/{owner_id}").status_code == 409
        me = c.get("/api/admin/auth/me").json()["id"]
        assert c.put(f"/api/admin/staff/{me}", json={"role": "admin"}).status_code == 409
        assert c.delete(f"/api/admin/staff/{me}").status_code == 409
    assert admin.delete(f"/api/admin/staff/{owner_id}").status_code == 409


def test_removing_someone_signs_them_out(admin):
    admin.post("/api/admin/staff", json={"email": "gone@example.com", "role": "super_admin"})
    with make_client() as c:
        sign_in_staff(c, "gone@example.com")
        assert c.get("/api/leads").status_code == 200
        assert admin.delete(f"/api/admin/staff/{_id(admin, 'gone@example.com')}").status_code == 204
        assert c.get("/api/leads").status_code == 401
        assert c.get("/api/admin/auth/me").json() is None


def test_changing_owner_email_replaces_the_owner(admin):
    from app.core import auth
    from app.core.database import SessionLocal

    try:
        auth.OWNER_EMAIL = "new-owner@example.com"
        with SessionLocal() as db:
            auth.ensure_owner(db)
        with make_client() as c:
            sign_in_staff(c, "new-owner@example.com")
            roles = {p["email"]: p["role"] for p in c.get("/api/admin/staff").json()}
        assert roles["new-owner@example.com"] == "owner" and OWNER_EMAIL not in roles
    finally:
        auth.OWNER_EMAIL = OWNER_EMAIL
        with SessionLocal() as db:
            auth.ensure_owner(db)
    assert admin.get("/api/admin/auth/me").json() is None  # the old owner row was removed
    sign_in_staff(admin, OWNER_EMAIL)
    assert admin.get("/api/admin/auth/me").json()["role"] == "owner"


# ---- the Google round trip, with Google itself faked ----

@pytest.fixture
def fake_google(monkeypatch):
    from app.core import google

    who = {"email": OWNER_EMAIL}
    monkeypatch.setattr(google, "enabled", lambda: True)
    monkeypatch.setattr(google, "exchange_code", lambda code, verifier, uri: "id-token")
    monkeypatch.setattr(google, "verify_id_token", lambda token, nonce: {**who, "name": "Google Name"})
    return who


def _round_trip(c, state=None):
    r = c.get("/api/admin/auth/google/start", follow_redirects=False)
    assert r.status_code == 303
    q = parse_qs(urlsplit(r.headers["location"]).query)
    assert q["code_challenge_method"] == ["S256"]
    return c.get("/api/admin/auth/google/callback", params={"code": "c", "state": state or q["state"][0]},
                 follow_redirects=False)


def test_google_sign_in_on_the_list(client, fake_google):
    with make_client() as c:
        r = _round_trip(c)
        assert r.headers["location"] == "/admin"
        me = c.get("/api/admin/auth/me").json()
        assert me["email"] == OWNER_EMAIL and me["name"] == "Google Name"
        assert c.post("/api/admin/auth/logout").status_code == 204
        assert c.get("/api/admin/auth/me").json() is None


def test_google_sign_in_not_on_the_list(client, fake_google):
    fake_google["email"] = "stranger@gmail.com"
    with make_client() as c:
        r = _round_trip(c)
        assert r.headers["location"] == "/admin/nema-pristupa"
        assert c.get("/api/admin/auth/me").json() is None


def test_google_sign_in_with_wrong_state(client, fake_google):
    with make_client() as c:
        r = _round_trip(c, state="forged")
        assert r.headers["location"] == "/admin?error=expired"
        assert c.get("/api/admin/auth/me").json() is None


def test_google_off_without_keys(client):
    with make_client() as c:
        assert c.get("/api/admin/auth/config").json()["google"] is False
        r = c.get("/api/admin/auth/google/start", follow_redirects=False)
        assert r.headers["location"] == "/admin?error=google_off"
