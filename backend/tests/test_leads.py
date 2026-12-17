import pytest

from .conftest import make_client, needs_db, sign_in

pytestmark = needs_db


@pytest.fixture(scope="module")
def user(client):
    """Signed in as an ordinary account (no admin role)."""
    with make_client() as c:
        yield sign_in(c, "ana@example.com", "Ana")


def test_visitor_must_sign_in(client):
    r = client.post("/api/leads", json={"source": "Kontakt", "name": "Edin", "phone": "062 111 222", "info": "zdravo"})
    assert r.status_code == 401


def test_user_sends_and_admin_handles(user, admin):
    r = user.post("/api/leads", json={"source": "Oglas", "listing_id": 1, "name": "Ana", "phone": "061 000 000",
                                      "info": "Da li je cijena fiksna?"})
    assert r.status_code == 201
    user.post("/api/leads", json={"source": "Kontakt", "name": "Ana", "phone": "062 333 444", "info": "Saradnja — zdravo"})
    leads = admin.get("/api/leads").json()
    assert [l["source"] for l in leads[:2]] == ["Kontakt", "Oglas"]
    oglas = leads[1]
    assert oglas["listing_addr"] == "Logavina, Stari Grad" and oglas["done"] is False
    assert oglas["contact"] == "ana@example.com / 061 000 000"  # the account's email, not the form's
    assert oglas["created_at"].endswith(("+01:00", "+02:00"))
    assert admin.patch(f"/api/leads/{oglas['id']}", json={"done": True}).json()["done"] is True
    assert admin.delete(f"/api/leads/{oglas['id']}").status_code == 204
    assert all(l["id"] != oglas["id"] for l in admin.get("/api/leads").json())


def test_email_from_the_form_is_ignored(user, admin):
    user.post("/api/leads", json={"source": "Prodaj", "name": "Ana", "phone": "061 999 999", "email": "fake@spam.com",
                                  "contact": "fake@spam.com", "info": "Stan"})
    assert admin.get("/api/leads").json()[0]["contact"] == "ana@example.com / 061 999 999"


def test_lead_validation(user):
    assert user.post("/api/leads", json={"source": "Spam", "name": "a", "phone": "061 111 222", "info": "c"}).status_code == 422
    assert user.post("/api/leads", json={"source": "Kontakt", "name": "", "phone": "061 111 222", "info": "c"}).status_code == 422
    assert user.post("/api/leads", json={"source": "Kontakt", "name": "a", "phone": "061 111 222", "info": "x" * 5001}).status_code == 422
    assert user.post("/api/leads", json={"source": "Kontakt", "name": "a", "phone": "abcdefgh", "info": "c"}).status_code == 400
    assert user.post("/api/leads", json={"source": "Kontakt", "name": "a", "info": "c"}).status_code == 422


def test_lead_speed_limit(user):
    body = {"source": "Kontakt", "name": "a", "phone": "061 111 222", "info": "c"}
    codes = [user.post("/api/leads", json=body).status_code for _ in range(11)]
    assert codes[-1] == 429
