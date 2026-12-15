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

    again = JsonStorage(path)  # qayta o'qish — ma'lumot saqlangan
    got = again.get(1001)
    assert got["status"] == "rejected" and got["reason"] == "Rasm aniq emas"
    assert again.pending() == []
    assert again.by_user(5)[0]["product"] == "Qatiq"
    assert await again.set_status(999, "verified") is None


def payload(**kw):
    base = {"t": "report", "storeId": "s7", "product": "Qatiq 1L", "category": "Sut", "note": ""}
    base.update(kw)
    return json.dumps(base)


def test_webapp_payload_ok():
    d = parse_payload(payload(expiredOn="2025-12-01"))
    assert d["store_id"] == "s7" and d["product"] == "Qatiq 1L" and d["expired_on"] == "2025-12-01"


@pytest.mark.parametrize(
    "raw",
    [
        "not json",
        json.dumps({"t": "other"}),
        payload(storeId="nope", expiredOn="2025-12-01"),
        payload(product=" ", expiredOn="2025-12-01"),
        payload(expiredOn="2999-01-01"),
    ],
)
def test_webapp_payload_rejected(raw):
    with pytest.raises(ValueError):
        parse_payload(raw)
