from .conftest import needs_db

pytestmark = needs_db


def test_visitor_sends_and_admin_handles(client, admin):
    r = client.post("/api/leads", json={"source": "Oglas", "listing_id": 1, "name": "Ana", "contact": "061 000 000",
                                        "info": "Da li je cijena fiksna?"})
    assert r.status_code == 201
    client.post("/api/leads", json={"source": "Kontakt", "name": "Edin", "contact": "062", "info": "Saradnja — zdravo"})
    leads = admin.get("/api/leads").json()
    assert [l["source"] for l in leads[:2]] == ["Kontakt", "Oglas"]
    oglas = leads[1]
    assert oglas["listing_addr"] == "Logavina, Stari Grad" and oglas["done"] is False
    assert oglas["created_at"].endswith(("+01:00", "+02:00"))
    assert admin.patch(f"/api/leads/{oglas['id']}", json={"done": True}).json()["done"] is True
    assert admin.delete(f"/api/leads/{oglas['id']}").status_code == 204
    assert all(l["id"] != oglas["id"] for l in admin.get("/api/leads").json())


def test_lead_validation(client):
    assert client.post("/api/leads", json={"source": "Spam", "name": "a", "contact": "b", "info": "c"}).status_code == 422
    assert client.post("/api/leads", json={"source": "Kontakt", "name": "", "contact": "b", "info": "c"}).status_code == 422
    assert client.post("/api/leads", json={"source": "Kontakt", "name": "a", "contact": "b", "info": "x" * 5001}).status_code == 422


def test_lead_speed_limit(client):
    body = {"source": "Kontakt", "name": "a", "contact": "b", "info": "c"}
    codes = [client.post("/api/leads", json=body).status_code for _ in range(11)]
    assert codes[-1] == 429
