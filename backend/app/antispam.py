from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .db import utcnow
from .models import PhotoHash, Report

PER_STORE_PER_DAY = 1
PER_DAY = 5
IMAGE_MAGIC = {b"\xff\xd8\xff": "jpg", b"\x89PNG": "png", b"RIFF": "webp"}


def check_limits(db: Session, reporter_key: str, limit_key: str) -> str | None:
    since = utcnow() - timedelta(days=1)
    recent = (
        select(Report.limit_key)
        .where(Report.reporter_key == reporter_key, Report.reported_at >= since, Report.status != "rejected")
    )
    keys = db.scalars(recent).all()
    if limit_key in keys:
        return "Bu do'kon haqida bugun xabar bergansiz. Ertaga qayta urinib ko'ring."
    if len(keys) >= PER_DAY:
        return f"Kunlik limit: {PER_DAY} ta shikoyat."
    return None


def known_photos(db: Session, hashes: list[str]) -> bool:
    return db.scalar(select(func.count()).select_from(PhotoHash).where(PhotoHash.sha256.in_(hashes))) > 0


def image_ext(data: bytes) -> str | None:
    for magic, ext in IMAGE_MAGIC.items():
        if data.startswith(magic) and (ext != "webp" or data[8:12] == b"WEBP"):
            return ext
    return None
