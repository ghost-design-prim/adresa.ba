"""The admin panel's people and roles. (Google sign-in itself is in test_auth.py.)"""
from .conftest import OWNER_EMAIL, make_client, needs_db, sign_in, sign_in_staff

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


def test_signed_in_but_not_on_the_list(client):
    with make_client() as c:
        sign_in(c, "visitor@example.com")
        assert c.get("/api/admin/auth/me").json() is None
        assert c.get("/api/leads").status_code == 403
        assert c.get("/api/admin/staff").status_code == 403


def test_accounts_to_pick_from(admin):
    with make_client() as c:
        sign_in(c, "picked@example.com", "Picked Person")
    accounts = admin.get("/api/admin/staff/accounts").json()
    assert {"email": "picked@example.com", "name": "Picked Person"} in accounts
    assert OWNER_EMAIL not in [a["email"] for a in accounts]
    admin.post("/api/admin/staff", json={"email": "picked@example.com", "role": "admin"})
    assert "picked@example.com" not in [a["email"] for a in admin.get("/api/admin/staff/accounts").json()]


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
        assert c.get("/api/leads").status_code == 403  # still signed in to the site, no longer staff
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
        assert admin.get("/api/admin/auth/me").json() is None  # the old owner lost access
        assert admin.get("/api/leads").status_code == 403
    finally:
        auth.OWNER_EMAIL = OWNER_EMAIL
        with SessionLocal() as db:
            auth.ensure_owner(db)
    assert admin.get("/api/admin/auth/me").json()["role"] == "owner"  # back, without signing in again
