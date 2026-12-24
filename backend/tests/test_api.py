import time
from datetime import UTC, datetime, timedelta

from tests.conftest import ADMIN, JPEG, PNG, init_data


def form(**kw):
    data = {"storeId": "s3", "product": "Kefir 1L", "expiredOn": str(datetime.now(UTC).date() - timedelta(days=10))}
    data.update(kw)
    return {k: v for k, v in data.items() if v is not None}


def photos(a=JPEG, b=PNG):
    return [("photos", ("a.jpg", a, "image/jpeg")), ("photos", ("b.png", b, "image/png"))]


def test_health_and_seed(client):
    assert client.get("/api/health").json() == {"ok": True}
    stores = client.get("/api/stores").json()
    assert len(stores) == 12 and stores[0]["grade"] == "A"
    assert client.get("/api/reports").json()["total"] == 15
    assert len(client.get("/api/promos").json()) == 7


def test_stores_near_and_filters(client):
    near = client.get("/api/stores", params={"lat": 39.7661, "lng": 64.4302, "radiusKm": 1}).json()
    assert near[0]["id"] == "s2" and near[0]["distanceKm"] < 0.01
    assert all(s["grade"] == "D" for s in client.get("/api/stores", params={"grade": "D"}).json())
    assert client.get("/api/stores", params={"q": "sarbon"}).json()[0]["id"] == "s7"
    assert client.get("/api/stores/nope").status_code == 404


def test_create_report_web(client, settings):
    r = client.post("/api/reports", data=form(lat=39.77, lng=64.42), files=photos())
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["status"] == "pending" and body["source"] == "web" and body["overdueDays"] == 10
    assert len(body["photos"]) == 2 and client.get(body["photos"][0]).status_code == 200
    assert body["reportedAt"].endswith("Z")
    assert client.get("/api/stores/s3").json()["reportsTotal"] == 9


def test_report_validation(client):
    future = str(datetime.now(UTC).date() + timedelta(days=1))
    assert client.post("/api/reports", data=form(expiredOn=future), files=photos()).status_code == 422
    assert client.post("/api/reports", data=form(), files=photos()[:1]).status_code == 422
    assert client.post("/api/reports", data=form(), files=photos(a=b"notimage")).status_code == 415
    assert client.post("/api/reports", data=form(), files=photos(a=PNG)).status_code == 409
    assert client.post("/api/reports", data=form(website="x"), files=photos()).status_code == 400
    assert client.post("/api/reports", data=form(storeId="nope"), files=photos()).status_code == 404


def test_limits_and_duplicate_photos(client):
    assert client.post("/api/reports", data=form(), files=photos()).status_code == 201
    again = client.post("/api/reports", data=form(), files=photos(a=JPEG + b"1", b=PNG + b"1"))
    assert again.status_code == 429
    reused = client.post("/api/reports", data=form(storeId="s4"), files=photos())
    assert reused.status_code == 409


def test_new_store_from_live_location(client):
    r = client.post(
        "/api/reports", data=form(storeId=None, newStoreName=" Hamid  aka ", newStoreLat=39.77, newStoreLng=64.42),
        files=photos(),
    )
    assert r.status_code == 201, r.text
    store = client.get(f"/api/stores/{r.json()['storeId']}").json()
    assert store["name"] == "Hamid aka" and store["custom"] and store["trust"] == 80
    missing = client.post("/api/reports", data=form(storeId=None, newStoreName="X"), files=photos())
    assert missing.status_code == 422


def test_telegram_init_data(client):
    ok = client.post("/api/reports", data=form(initData=init_data(42)), files=photos())
    assert ok.status_code == 201 and ok.json()["source"] == "telegram" and ok.json()["author"] == "Ali"
    bad = client.post("/api/reports", data=form(initData=init_data(42, token="9:x")), files=photos())
    assert bad.status_code == 401
    old = client.post("/api/reports", data=form(initData=init_data(42, auth_date=time.time() - 3 * 86400)))
    assert old.status_code == 401


def test_no_photos_only_in_test_mode(client, settings):
    assert client.post("/api/reports", data=form()).status_code == 422
    settings.allow_no_photos = True
    assert client.post("/api/reports", data=form()).status_code == 201


def test_admin_requires_token(client):
    assert client.get("/api/admin/queue").status_code == 401
    assert client.get("/api/admin/queue", headers={"Authorization": "Bearer wrong"}).status_code == 401


def test_admin_moderation_changes_trust(client):
    rid = client.post("/api/reports", data=form(storeId="s7"), files=photos()).json()["id"]
    assert any(r["id"] == rid for r in client.get("/api/admin/queue", headers=ADMIN).json())
    before = client.get("/api/stores/s7").json()["trust"]
    assert client.post(f"/api/admin/reports/{rid}/verify", headers=ADMIN).json()["status"] == "verified"
    assert client.get("/api/stores/s7").json()["trust"] == before - 6
    rej = client.post(f"/api/admin/reports/{rid}/reject", headers=ADMIN, json={"reason": "Rasm aniq emas"})
    assert rej.json()["rejectReason"] == "Rasm aniq emas"
    assert client.get("/api/stores/s7").json()["trust"] == before
    stats = client.get("/api/admin/stats", headers=ADMIN).json()
    assert stats["stores"] == 12 and sum(stats["byGrade"].values()) == 12


def test_owner_reply_and_promos(client, owner):
    assert client.get("/api/owner/store", headers={"X-Owner-Token": "bad"}).status_code == 401
    trust = client.get("/api/owner/store", headers=owner).json()["trust"]
    rid = client.get("/api/owner/reports", headers=owner).json()[0]["id"]
    client.post(f"/api/owner/reports/{rid}/reply", headers=owner, json={"text": "Olib tashladik"})
    client.post(f"/api/owner/reports/{rid}/reply", headers=owner, json={"text": "Yana tekshirdik"})
    assert client.get("/api/stores/s7").json()["trust"] == trust + 1

    other = client.get("/api/reports", params={"storeId": "s1"}).json()["items"][0]["id"]
    assert client.post(f"/api/owner/reports/{other}/reply", headers=owner, json={"text": "Salom"}).status_code == 404

    ends = (datetime.now(UTC) + timedelta(hours=5)).isoformat()
    promo = {"product": "Yogurt", "oldPrice": 10000, "newPrice": 7000, "bestBefore": "2027-01-01", "endsAt": ends}
    p = client.post("/api/owner/promos", headers=owner, json=promo)
    assert p.status_code == 201 and p.json()["discount"] == 30
    assert client.get("/api/stores/s7").json()["trust"] == trust + 3
    assert client.post("/api/owner/promos", headers=owner, json={**promo, "newPrice": 10000}).status_code == 422
    assert client.delete(f"/api/owner/promos/{p.json()['id']}", headers=owner).status_code == 204


def test_reset_demo(client):
    client.post("/api/reports", data=form(), files=photos())
    assert client.post("/api/admin/reset-demo", headers=ADMIN).status_code == 204
    assert client.get("/api/reports").json()["total"] == 15



def test_click_and_collect_tariffs_and_reservations(client, owner):
    # owner fixture is store "s7" (unsubscribed by default)
    assert client.get("/api/owner/subscription", headers=owner).json() is None

    # 50% discount product without subscription or payPerPostPaid -> 402 Payment Required
    p50 = {"name": "50% Sut", "category": "Sut", "price": 20000, "salePrice": 10000, "stockQty": 10, "marketPlus": True}
    assert client.post("/api/owner/products", headers=owner, json=p50).status_code == 402

    # With one-time Pay-per-post payment -> 201 Created
    paid = client.post("/api/owner/products", headers=owner, json={**p50, "payPerPostPaid": True})
    assert paid.status_code == 201
    prod_id = paid.json()["id"]
    assert paid.json()["discount"] == 50 and paid.json()["billingSource"] == "pay_per_post"

    # Fill up remaining free product slots (limit = 5)
    for i in range(4):
        r = client.post("/api/owner/products", headers=owner, json={"name": f"Oddiy {i}", "price": 12000, "stockQty": 5})
        assert r.status_code == 201
    assert client.post("/api/owner/products", headers=owner, json={"name": "Limit ortiq", "price": 12000, "stockQty": 5}).status_code == 402

    # Activate monthly PRO subscription -> unlimited products + free 50% discounts
    sub = client.post("/api/owner/subscription", headers=owner)
    assert sub.status_code == 201 and sub.json()["status"] == "active"
    sub_50 = client.post("/api/owner/products", headers=owner, json={"name": "Obuna 50% Non", "price": 8000, "salePrice": 4000, "stockQty": 12})
    assert sub_50.status_code == 201 and sub_50.json()["billingSource"] == "subscription"

    # Buyer browses MarketPlus & 50% products and places a Click & Collect reservation
    mp_list = client.get("/api/products", params={"storeId": "s7", "discount50": True}).json()
    assert len(mp_list) == 2

    res = client.post(
        "/api/reservations",
        json={
            "storeId": "s7",
            "customerName": "Sardor",
            "customerPhone": "+998901234567",
            "pickupSlot": "17:00",
            "note": "Soat 17:00 da olib ketaman",
            "paymentMethod": "at_pickup",
            "items": [{"productId": prod_id, "qty": 3}],
        },
    )
    assert res.status_code == 201, res.text
    res_data = res.json()
    res_id = res_data["id"]
    pin_code = res_data["code"]
    assert res_data["totalAmount"] == 30000 and res_data["savedAmount"] == 30000

    # Stock is reserved (10 total, 3 reserved -> 7 available)
    s7_prods = client.get("/api/stores/s7/products").json()
    target = next(p for p in s7_prods if p["id"] == prod_id)
    assert target["reservedQty"] == 3 and target["availableQty"] == 7

    # Seller marks order as READY, verifies PIN, and completes handover
    ready = client.post(f"/api/owner/reservations/{res_id}/ready", headers=owner)
    assert ready.status_code == 200 and ready.json()["status"] == "ready"
    assert client.post(f"/api/owner/reservations/{res_id}/complete", headers=owner, json={"code": "0000"}).status_code == 422
    done = client.post(f"/api/owner/reservations/{res_id}/complete", headers=owner, json={"code": pin_code})
    assert done.status_code == 200 and done.json()["status"] == "completed" and done.json()["paymentStatus"] == "paid"

    # Physical stock deducted (10 - 3 = 7, reserved = 0)
    target_after = next(p for p in client.get("/api/stores/s7/products").json() if p["id"] == prod_id)
    assert target_after["stockQty"] == 7 and target_after["reservedQty"] == 0

    # Edge case: Subscription expires -> pauses excess items & reverts subscription-free 50% promo, keeps pay_per_post 50% promo!
    client.post("/api/owner/subscription/expire", headers=owner)
    owner_prods = client.get("/api/owner/products", headers=owner).json()
    assert sum(1 for p in owner_prods if p["status"] == "active") == 5
    assert sum(1 for p in owner_prods if p["status"] == "paused_limit") == 1
    sub_prod = next(p for p in owner_prods if p["id"] == sub_50.json()["id"])
    paid_prod = next(p for p in owner_prods if p["id"] == prod_id)
    assert sub_prod["salePrice"] is None
    assert paid_prod["salePrice"] == 10000


def test_overdue_reservation_auto_expires_and_releases_stock(client):
    prods = client.get("/api/stores/s1/products").json()
    pid = prods[0]["id"]
    initial_avail = prods[0]["availableQty"]

    past_pickup = (datetime.now(UTC) - timedelta(hours=2)).isoformat()
    res = client.post(
        "/api/reservations",
        json={
            "storeId": "s1",
            "customerName": "Kelmagan Xaridor",
            "customerPhone": "+998900001122",
            "pickupSlot": "11:00",
            "pickupAt": past_pickup,
            "paymentMethod": "online",
            "items": [{"productId": pid, "qty": 2}],
        },
    )
    assert res.status_code == 201
    rid = res.json()["id"]

    exp = client.post("/api/reservations/expire-overdue").json()
    assert exp["expired"] >= 1

    expired_res = client.get(f"/api/reservations/{rid}").json()
    assert expired_res["status"] == "expired" and expired_res["paymentStatus"] == "refunded"

    after_avail = next(p for p in client.get("/api/stores/s1/products").json() if p["id"] == pid)["availableQty"]
    assert after_avail == initial_avail
