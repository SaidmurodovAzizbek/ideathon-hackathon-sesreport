"""Web App → bot HTTP endpoint: imzo, rasmlar, limitlar."""
import hashlib
import hmac
import io
import json
import time
from datetime import datetime, timezone
from types import SimpleNamespace
from urllib.parse import urlencode

import aiohttp
import pytest
from aiohttp.test_utils import TestClient, TestServer

from app.config import Settings
from app.storage import JsonStorage
from app.web import build_app, check_photo_times, verify_init_data

TOKEN = "123456:TEST-token-for-unit-tests"


def sign(user_id=42, auth_date=None, token=TOKEN) -> str:
    fields = {
        "auth_date": str(int(auth_date or time.time())),
        "query_id": "AAE",
        "user": json.dumps({"id": user_id, "first_name": "Ali", "last_name": "Valiyev"}, separators=(",", ":")),
    }
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
    secret = hmac.new(b"WebAppData", token.encode(), hashlib.sha256).digest()
    fields["hash"] = hmac.new(secret, dcs.encode(), hashlib.sha256).hexdigest()
    return urlencode(fields)


def test_verify_init_data_ok():
    assert verify_init_data(TOKEN, sign(7)).user.id == 7


def test_verify_init_data_bad_signature():
    with pytest.raises(ValueError, match="imzo"):
        verify_init_data(TOKEN, sign(7, token="999:other"))


def test_verify_init_data_expired():
    with pytest.raises(ValueError, match="eskirgan"):
        verify_init_data(TOKEN, sign(7, auth_date=time.time() - 3 * 86400))


def test_photo_times():
    now = time.time()
    fresh = datetime.fromtimestamp(now - 60, timezone.utc).isoformat()
    old = datetime.fromtimestamp(now - 3600, timezone.utc).isoformat()
    check_photo_times([fresh, fresh], now)
    with pytest.raises(ValueError):
        check_photo_times([fresh, old], now)


class FakeBot:
    def __init__(self):
        self.sent = []
        self.n = 0

    async def send_media_group(self, chat_id, media):
        out = []
        for _ in media:
            self.n += 1
            out.append(SimpleNamespace(photo=[SimpleNamespace(file_id=f"F{self.n}", file_unique_id=f"U{self.n}")]))
        self.sent.append(("media", chat_id, len(media)))
        return out

    async def send_message(self, chat_id, text, **kw):
        self.sent.append(("msg", chat_id, text))


def form(init, payload, photos=(b"\xff\xd8one", b"\xff\xd8two")):
    fd = aiohttp.FormData()
    fd.add_field("initData", init)
    fd.add_field("payload", json.dumps(payload))
    for i, b in enumerate(photos):
        fd.add_field(f"photo{i}", io.BytesIO(b), filename=f"p{i}.jpg", content_type="image/jpeg")
    return fd


def good_payload(**kw):
    now = datetime.now(timezone.utc).isoformat()
    p = {"storeId": "s7", "product": "Qatiq", "category": "Sut", "note": "", "expiredOn": "2025-12-01", "lat": 39.77, "lng": 64.42, "photosTakenAt": [now, now]}
    p.update(kw)
    return p


@pytest.fixture
async def client(tmp_path):
    bot = FakeBot()
    db = JsonStorage(tmp_path / "r.json")
    app = build_app(bot, db, Settings(bot_token=TOKEN))
    async with TestClient(TestServer(app)) as c:
        c.bot, c.db = bot, db
        yield c


async def test_report_saved_and_photos_forwarded(client):
    r = await client.post("/api/webapp/report", data=form(sign(42), good_payload()))
    j = await r.json()
    assert r.status == 200 and j["ok"], j
    rec = client.db.get(j["id"])
    assert rec["user_id"] == 42 and rec["photos"] == ["F1", "F2"] and rec["source"] == "webapp"
    assert rec["overdue_days"] > 0 and rec["lat"] == 39.77
    assert ("media", 42, 2) in client.bot.sent


async def test_new_store_created(client):
    p = good_payload(storeId=None, newStore={"name": "Hamid aka", "lat": 39.77, "lng": 64.42})
    j = await (await client.post("/api/webapp/report", data=form(sign(42), p))).json()
    assert j["ok"]
    assert client.db.stores[0]["name"] == "Hamid aka"
    stores = await (await client.get("/api/stores")).json()
    assert stores[0]["id"] == "u1" and stores[0]["custom"]


async def test_bad_signature_rejected(client):
    r = await client.post("/api/webapp/report", data=form("hash=bad&user=x", good_payload()))
    assert r.status == 401


async def test_same_photo_twice_rejected(client):
    r = await client.post("/api/webapp/report", data=form(sign(), good_payload(), photos=(b"same", b"same")))
    assert r.status == 400


async def test_daily_limit_per_store(client):
    assert (await client.post("/api/webapp/report", data=form(sign(), good_payload()))).status == 200
    r = await client.post("/api/webapp/report", data=form(sign(), good_payload(), photos=(b"\xff3", b"\xff4")))
    assert r.status == 429


async def test_old_photos_rejected(client):
    r = await client.post("/api/webapp/report", data=form(sign(), good_payload(photosTakenAt=["2020-01-01T00:00:00Z", "2020-01-01T00:00:00Z"])))
    assert r.status == 400


async def test_no_photos_rejected_by_default(client):
    r = await client.post("/api/webapp/report", data=form(sign(), good_payload(photosTakenAt=[]), photos=()))
    assert r.status == 400


async def test_no_photos_allowed_in_test_mode(tmp_path):
    bot, db = FakeBot(), JsonStorage(tmp_path / "r.json")
    app = build_app(bot, db, Settings(bot_token=TOKEN, allow_no_photos=True))
    async with TestClient(TestServer(app)) as c:
        r = await c.post("/api/webapp/report", data=form(sign(42), good_payload(photosTakenAt=[]), photos=()))
        j = await r.json()
        assert r.status == 200 and j["ok"], j
        assert db.get(j["id"])["photos"] == []
        assert bot.sent[0][0] == "msg"
