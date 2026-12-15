from datetime import date, datetime

from sqlalchemy import JSON, Date, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base, utcnow


class Store(Base):
    __tablename__ = "stores"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(20), default="minimarket")
    address: Mapped[str] = mapped_column(String(200), default="")
    district: Mapped[str] = mapped_column(String(80), default="")
    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    trust: Mapped[int] = mapped_column(Integer, default=80)
    trend: Mapped[int] = mapped_column(Integer, default=0)
    reports_total: Mapped[int] = mapped_column(Integer, default=0)
    reports_verified: Mapped[int] = mapped_column(Integer, default=0)
    open_hours: Mapped[str] = mapped_column(String(40), default="—")
    custom: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    store_id: Mapped[str] = mapped_column(ForeignKey("stores.id"), index=True)
    product: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(60), default="Boshqa")
    expired_on: Mapped[date] = mapped_column(Date)
    reported_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    status: Mapped[str] = mapped_column(String(10), default="pending", index=True)
    source: Mapped[str] = mapped_column(String(10), default="web")
    note: Mapped[str] = mapped_column(Text, default="")
    author: Mapped[str] = mapped_column(String(60), default="Anonim")
    reporter_key: Mapped[str] = mapped_column(String(64), default="", index=True)
    limit_key: Mapped[str] = mapped_column(String(160), default="")
    photos: Mapped[list[str]] = mapped_column(JSON, default=list)
    lat: Mapped[float | None] = mapped_column(Float)
    lng: Mapped[float | None] = mapped_column(Float)
    penalty: Mapped[int] = mapped_column(Integer, default=0)
    reject_reason: Mapped[str | None] = mapped_column(String(200))
    reply_text: Mapped[str | None] = mapped_column(Text)
    reply_at: Mapped[datetime | None] = mapped_column(DateTime)

    store: Mapped[Store] = relationship()

    @property
    def overdue_days(self) -> int:
        return (self.reported_at.date() - self.expired_on).days

    @property
    def reply(self) -> dict | None:
        return {"text": self.reply_text, "at": self.reply_at} if self.reply_text else None


class PhotoHash(Base):
    __tablename__ = "photo_hashes"

    sha256: Mapped[str] = mapped_column(String(64), primary_key=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("reports.id", ondelete="CASCADE"))


class Promo(Base):
    __tablename__ = "promos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    store_id: Mapped[str] = mapped_column(ForeignKey("stores.id"), index=True)
    product: Mapped[str] = mapped_column(String(120))
    old_price: Mapped[int] = mapped_column(Integer)
    new_price: Mapped[int] = mapped_column(Integer)
    best_before: Mapped[date] = mapped_column(Date)
    ends_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    qty: Mapped[int] = mapped_column(Integer, default=1)
    tag: Mapped[str] = mapped_column(String(40), default="Aksiya")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class OwnerToken(Base):
    __tablename__ = "owner_tokens"

    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    store_id: Mapped[str] = mapped_column(ForeignKey("stores.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
