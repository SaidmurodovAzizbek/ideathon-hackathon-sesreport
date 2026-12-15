import hashlib
import hmac
import json
import time
from urllib.parse import urlencode

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

ADMIN = {"Authorization": "Bearer admin-test"}
BOT_TOKEN = "123:test"
JPEG = b"\xff\xd8\xff\xe0" + b"0" * 64
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64


def init_data(user_id: int = 7, auth_date: float | None = None, token: str = BOT_TOKEN) -> str:
    fields = {"auth_date": str(int(auth_date or time.time())), "user": json.dumps({"id": user_id, "first_name": "Ali"})}
    check = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
    secret = hmac.new(b"WebAppData", token.encode(), hashlib.sha256).digest()
    return urlencode({**fields, "hash": hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()})


@pytest.fixture
def settings(tmp_path) -> Settings:
    return Settings(
        _env_file=None, database_url="sqlite://", media_dir=tmp_path / "media", admin_token="admin-test",
        bot_token=BOT_TOKEN,
    )


@pytest.fixture
def client(settings):
    with TestClient(create_app(settings)) as c:
        yield c


@pytest.fixture
def owner(client):
    token = client.post("/api/admin/stores/s7/owner-token", headers=ADMIN).json()["token"]
    return {"X-Owner-Token": token}
