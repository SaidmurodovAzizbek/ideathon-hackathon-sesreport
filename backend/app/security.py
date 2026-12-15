import hashlib
import hmac
import json
import secrets
import time
from typing import Annotated
from urllib.parse import parse_qsl

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session

from .config import Settings
from .db import get_db
from .models import OwnerToken


def get_settings_dep(request: Request) -> Settings:
    return request.app.state.settings


SettingsDep = Annotated[Settings, Depends(get_settings_dep)]
DbDep = Annotated[Session, Depends(get_db)]


def sha256(s: str | bytes) -> str:
    return hashlib.sha256(s.encode() if isinstance(s, str) else s).hexdigest()


def require_admin(settings: SettingsDep, authorization: Annotated[str, Header()] = "") -> None:
    token = authorization.removeprefix("Bearer ").strip()
    if not token or not secrets.compare_digest(token, settings.admin_token):
        raise HTTPException(401, "Admin token noto'g'ri")


def owner_store_id(db: DbDep, x_owner_token: Annotated[str, Header()] = "") -> str:
    row = db.get(OwnerToken, sha256(x_owner_token)) if x_owner_token else None
    if row is None:
        raise HTTPException(401, "Do'kon egasi tokeni noto'g'ri")
    return row.store_id


def issue_owner_token(db: Session, store_id: str) -> str:
    token = secrets.token_urlsafe(24)
    db.add(OwnerToken(token_hash=sha256(token), store_id=store_id))
    return token


def verify_init_data(bot_token: str, init_data: str, ttl: int, now: float | None = None) -> dict:
    """Validate Telegram Web App initData (HMAC-SHA256) and return the user object."""
    fields = dict(parse_qsl(init_data, keep_blank_values=True))
    received = fields.pop("hash", "")
    check = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
    secret = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
    expected = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if not bot_token or not received or not hmac.compare_digest(expected, received):
        raise ValueError("Telegram imzosi noto'g'ri")
    if (now or time.time()) - int(fields.get("auth_date", 0)) > ttl:
        raise ValueError("Telegram sessiyasi eskirgan")
    try:
        user = json.loads(fields["user"])
        int(user["id"])
    except (KeyError, ValueError, TypeError) as e:
        raise ValueError("Foydalanuvchi aniqlanmadi") from e
    return user
