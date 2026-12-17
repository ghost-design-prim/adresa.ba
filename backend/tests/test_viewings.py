import pytest

from .conftest import make_client, needs_db, sign_in

pytestmark = needs_db


@pytest.fixture(scope="module")
def guest(client):
    """Not signed in (the module's `client` is signed in below, since booking needs an account)."""
    with make_client() as c:
        yield c


@pytest.fixture(scope="module", autouse=True)
def _signed_in(client):
    sign_in(client, "kupac@example.com", "Kupac")


def _free(c):
    data = c.get("/api/viewings/slots").json()
    assert len(data["days"]) == 7
    assert data["days"][0]["slots"] == []  # no same-day bookings
    return [s for d in data["days"] for s in d["slots"]]


def _book(c, slot, listing_id=1, phone="061 111 222", name="Kupac"):
    return c.post("/api/viewings", json={"listing_id": listing_id, "starts_at": slot, "name": name, "phone": phone})


def test_visitor_must_sign_in_to_book(client, guest):
    assert _book(guest, _free(client)[0]).status_code == 401


def test_book_and_cancel_with_token(client):
    free = _free(client)
    r = _book(client, free[0])
    assert r.status_code == 201, r.text
    v = r.json()
    assert v["listing_addr"] == "Logavina, Stari Grad" and v["token"]
    assert free[0] not in _free(client)
    with make_client() as other:
        sign_in(other, "other@example.com")
        assert _book(other, free[0], listing_id=2, phone="062 999 888").status_code == 409  # taken
        assert other.post(f"/api/viewings/{v['id']}/cancel", json={"token": "wrong"}).status_code == 404
    mine = client.post("/api/viewings/mine", json={"tokens": [v["token"]]}).json()
    assert [m["id"] for m in mine] == [v["id"]]
    assert client.post(f"/api/viewings/{v['id']}/cancel", json={"token": v["token"]}).status_code == 204
    assert free[0] in _free(client)


def test_limits_per_person(client):
    free = _free(client)
    tokens = []
    r = _book(client, free[1], listing_id=3, phone="+387 63 555 444")
    tokens.append(r.json()["token"])
    r = _book(client, free[2], listing_id=3, phone="063555444")  # same person, same listing
    assert r.status_code == 409 and "ovaj oglas" in r.json()["detail"]
    for i, lid in enumerate((4, 5)):
        tokens.append(_book(client, free[3 + i], listing_id=lid, phone="063 555 444").json()["token"])
    r = _book(client, free[6], listing_id=6, phone="063-555-444")
    assert r.status_code == 409 and "maksimum" in r.json()["detail"]
    mine = client.post("/api/viewings/mine", json={"tokens": tokens}).json()
    for m, t in zip(mine, tokens):
        client.post(f"/api/viewings/{m['id']}/cancel", json={"token": t})


def test_signed_in_bookings_belong_to_the_account(client):
    free = _free(client)
    with make_client() as c:
        sign_in(c, "viewer@example.com", "V")
        v = _book(c, free[0], phone="064 123 456").json()
        assert [m["id"] for m in c.post("/api/viewings/mine", json={"tokens": []}).json()] == [v["id"]]
        assert c.post(f"/api/viewings/{v['id']}/cancel", json={}).status_code == 204


def test_slot_must_be_real(client):
    free = _free(client)
    odd = free[0][:14] + "07" + free[0][16:]  # :07 is not a slot
    assert _book(client, odd).status_code == 409
    assert _book(client, free[0].split("+")[0]).status_code == 400  # no time zone
    assert _book(client, free[0], listing_id=99999).status_code == 404
    assert _book(client, free[0], phone="12").status_code == 422


def test_admin_blocks_and_sees_bookings(client, admin):
    data = client.get("/api/viewings/slots").json()
    day = next(d for d in data["days"] if len(d["slots"]) > 3)
    r = admin.post("/api/admin/blocks", json={"day": day["date"], "starts_at": [day["slots"][0]]})
    assert r.status_code == 201
    assert day["slots"][0] not in _free(client)

    v = _book(client, day["slots"][1], phone="065 000 111").json()
    listing = admin.get("/api/admin/viewings").json()
    assert v["id"] in [x["id"] for x in listing["upcoming"]]

    r = admin.post("/api/admin/blocks", json={"day": day["date"], "all_day": True})
    assert not any(d["date"] == day["date"] and d["slots"] for d in client.get("/api/viewings/slots").json()["days"])
    for b in admin.get("/api/admin/blocks").json():
        assert admin.delete(f"/api/admin/blocks/{b['id']}").status_code == 204
    assert day["slots"][0] in _free(client)

    assert admin.delete(f"/api/admin/viewings/{v['id']}").status_code == 204
    free_today = admin.get("/api/admin/free-slots").json()
    assert len(free_today) == 7
