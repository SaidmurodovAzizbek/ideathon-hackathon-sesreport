import json

import pytest

from app.handlers.webapp import parse_payload
from app.storage import JsonStorage


async def test_storage_roundtrip(tmp_path):
    path = tmp_path / "reports.json"
    db = JsonStorage(path)
    r = await db.add_report({"user_id": 5, "store_id": "s1", "product": "Qatiq"})
    assert r["id"] == 1001 and r["status"] == "pending"
    await db.set_status(r["id"], "rejected", "Rasm aniq emas")
    st = await db.add_store("Hamid aka", 39.77, 64.42, by=5)
    assert st["id"] == "u1" and st["custom"]

    again = JsonStorage(path)  # qayta o'qish — ma'lumot saqlangan
    got = again.get(1001)
    assert got["status"] == "rejected" and got["reason"] == "Rasm aniq emas"
    assert again.pending() == []
    assert again.by_user(5)[0]["product"] == "Qatiq"
    assert again.stores[0]["name"] == "Hamid aka"
    assert await again.set_status(999, "verified") is None


def payload(**kw):
    base = {"storeId": "s7", "product": "Qatiq 1L", "category": "Sut", "note": "", "expiredOn": "2025-12-01"}
    base.update(kw)
    return json.dumps(base)


def test_webapp_payload_ok():
    d = parse_payload(payload(lat=39.77, lng=64.42))
    assert d["store_id"] == "s7" and d["product"] == "Qatiq 1L" and d["expired_on"] == "2025-12-01"
    assert d["lat"] == 39.77


def test_webapp_payload_new_store():
    d = parse_payload(payload(storeId=None, newStore={"name": " Hamid  aka ", "lat": 39.77, "lng": 64.42, "kind": "x"}))
    assert d["new_store"]["name"] == "Hamid aka"
    assert d["new_store"]["kind"] == "minimarket"
    assert "store_id" not in d


def test_webapp_payload_custom_store_lookup():
    extra = [{"id": "u1", "name": "Yangi", "lat": 1, "lng": 1, "trust": 80}]
    assert parse_payload(payload(storeId="u1"), extra)["store_id"] == "u1"


@pytest.mark.parametrize(
    "raw",
    [
        "not json",
        json.dumps([1, 2]),
        payload(storeId="nope"),
        payload(product=" "),
        payload(expiredOn="2999-01-01"),
        payload(newStore={"name": "A"}),
        payload(newStore={"name": "Yangi", "lat": 999, "lng": 64}),
    ],
)
def test_webapp_payload_rejected(raw):
    with pytest.raises(ValueError):
        parse_payload(raw)
