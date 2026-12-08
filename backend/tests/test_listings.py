from io import BytesIO

from PIL import Image

from .conftest import make_client, needs_db

pytestmark = needs_db

NEW = {"addr": "Skenderija, Centar", "deal": "prodaja", "type": "stan", "mun": "centar", "price": 199000,
       "m2": 63, "rooms": 2, "floor": "3. sprat", "description": "Svijetao stan."}


def _jpeg(w, h, color=(180, 92, 52)):
    out = BytesIO()
    Image.new("RGB", (w, h), color).save(out, "JPEG")
    return out.getvalue()


def test_demo_listings_are_seeded(client):
    rows = client.get("/api/listings").json()
    assert len(rows) == 21
    featured = client.get("/api/listings?featured=true").json()
    assert [l["addr"] for l in featured] == ["Logavina, Stari Grad", "Grbavica, Novo Sarajevo",
                                             "Marijin Dvor, Centar", "Ilidža, kuća s baštom"]


def test_filters_and_sorting(client):
    rent = client.get("/api/listings?deal=najam").json()
    assert len(rent) == 6 and all(l["deal"] == "najam" for l in rent)
    centar = client.get("/api/listings?deal=prodaja&mun=centar&type=stan").json()
    assert {l["addr"] for l in centar} == {"Marijin Dvor, Centar", "Ciglane, Centar", "Bjelave, Centar", "Breka, Centar"}
    cheap = client.get("/api/listings?deal=prodaja&min_price=0&max_price=150000").json()
    assert all(l["price"] < 150000 for l in cheap) and len(cheap) == 3
    asc = [l["price"] for l in client.get("/api/listings?deal=najam&sort=price-asc").json()]
    assert asc == sorted(asc)
    ids = client.get("/api/listings?ids=3,1").json()
    assert {l["id"] for l in ids} == {1, 3}


def test_not_found(client):
    assert client.get("/api/listings/99999").status_code == 404


def test_admin_creates_edits_and_deletes(admin, client):
    r = admin.post("/api/listings", json=NEW)
    assert r.status_code == 201, r.text
    lid = r.json()["id"]
    assert r.json()["photo"] in {f"p{i}" for i in range(1, 9)}
    r = admin.put(f"/api/listings/{lid}", json={**NEW, "price": 189000, "deal": "najam"})
    assert r.json()["price"] == 189000 and r.json()["deal"] == "najam"
    assert client.get(f"/api/listings/{lid}").json()["price"] == 189000
    assert admin.delete(f"/api/listings/{lid}").status_code == 204
    assert client.get(f"/api/listings/{lid}").status_code == 404


def test_listing_validation(admin):
    assert admin.post("/api/listings", json={**NEW, "mun": "mostar"}).status_code == 422
    assert admin.post("/api/listings", json={**NEW, "price": 0}).status_code == 422
    assert admin.post("/api/listings", json={**NEW, "addr": "   "}).status_code == 422
    assert admin.post("/api/listings", json={**NEW, "type": "garaza"}).status_code == 422


def test_photos(admin, client):
    lid = admin.post("/api/listings", json=NEW).json()["id"]
    files = [("files", ("a.jpg", _jpeg(5000, 3000), "image/jpeg")), ("files", ("b.jpg", _jpeg(800, 600, (0, 0, 0)), "image/jpeg"))]
    r = admin.post(f"/api/listings/{lid}/photos", files=files)
    assert r.status_code == 200, r.text
    photos = r.json()["photos"]
    assert len(photos) == 2 and r.json()["vidik"] == 2
    big = photos[0]
    assert (big["orig_width"], big["orig_height"]) == (5000, 3000)
    assert max(big["width"], big["height"]) == 3840  # kept at 4K
    img = client.get(f"/api/photos/{big['id']}")
    assert img.status_code == 200 and img.headers["content-type"] == "image/jpeg"
    assert "immutable" in img.headers["cache-control"]

    order = [photos[1]["id"], photos[0]["id"]]
    r = admin.put(f"/api/listings/{lid}/photos/order", json={"ids": order})
    assert [p["id"] for p in r.json()["photos"]] == order
    assert admin.put(f"/api/listings/{lid}/photos/order", json={"ids": order[:1]}).status_code == 400

    r = admin.delete(f"/api/listings/{lid}/photos/{order[0]}")
    assert [p["id"] for p in r.json()["photos"]] == [order[1]]
    assert client.get(f"/api/photos/{order[0]}").status_code == 404

    bad = admin.post(f"/api/listings/{lid}/photos", files=[("files", ("x.jpg", b"not a picture", "image/jpeg"))])
    assert bad.status_code == 400


def test_favorites(client):
    with make_client() as c:
        c.post("/api/auth/register", json={"name": "F", "email": "fav@example.com", "password": "lozinka123"})
        assert c.post("/api/favorites", json={"ids": [2, 1, 99999]}).status_code == 204
        assert c.post("/api/favorites", json={"ids": [1]}).status_code == 204  # twice is fine
        assert sorted(l["id"] for l in c.get("/api/favorites").json()) == [1, 2]
        c.delete("/api/favorites/1")
        assert [l["id"] for l in c.get("/api/favorites").json()] == [2]
        c.delete("/api/favorites")
        assert c.get("/api/favorites").json() == []
