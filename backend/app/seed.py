import json
from datetime import timedelta
from pathlib import Path

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from .db import utcnow
from .models import OwnerToken, PhotoHash, Product, Promo, Report, Reservation, ReservationItem, Store, Subscription
from .trust import penalty_for

SEED = Path(__file__).with_name("seed.json")
STORE_FIELDS = {
    "id": "id", "name": "name", "kind": "kind", "address": "address", "district": "district", "lat": "lat",
    "lng": "lng", "trust": "trust", "trend": "trend", "reportsTotal": "reports_total",
    "reportsVerified": "reports_verified", "openHours": "open_hours",
}


def seed_demo(db: Session, force: bool = False) -> bool:
    """Load the same demo data the frontend uses; dates are stored relative to now."""
    if not force and db.scalar(select(func.count()).select_from(Store)):
        return False
    for model in (ReservationItem, Reservation, Product, Subscription, PhotoHash, OwnerToken, Promo, Report, Store):
        db.execute(delete(model))
    data = json.loads(SEED.read_text(encoding="utf-8"))
    now = utcnow()
    db.add_all(Store(**{dst: s[src] for src, dst in STORE_FIELDS.items()}) for s in data["stores"])
    for r in data["reports"]:
        reported_at = now - timedelta(hours=r["reportedHoursAgo"])
        expired_on = now.date() - timedelta(days=r["expiredDaysAgo"])
        reply = r.get("reply")
        db.add(Report(
            store_id=r["storeId"], product=r["product"], category=r["category"], expired_on=expired_on,
            reported_at=reported_at, status=r["status"], source=r["source"], note=r["note"], author=r["author"],
            limit_key=r["storeId"], reject_reason=r.get("rejectReason"),
            penalty=penalty_for((reported_at.date() - expired_on).days) if r["status"] == "verified" else 0,
            reply_text=reply["text"] if reply else None, reply_at=reported_at + timedelta(hours=2) if reply else None,
        ))
    db.add_all(
        Promo(
            store_id=p["storeId"], product=p["product"], old_price=p["oldPrice"], new_price=p["newPrice"],
            qty=p["qty"], tag=p["tag"], ends_at=now + timedelta(hours=p["endsInHours"]),
            best_before=now.date() + timedelta(days=p["bestBeforeInDays"]),
        )
        for p in data["promos"]
    )
    db.add_all([
        Subscription(store_id="s1", plan="monthly_pro", price_paid=149_000, starts_at=now - timedelta(days=10), ends_at=now + timedelta(days=20), status="active"),
        Subscription(store_id="s4", plan="monthly_pro", price_paid=149_000, starts_at=now - timedelta(days=5), ends_at=now + timedelta(days=25), status="active"),
    ])
    db.add_all([
        Product(store_id="s1", name="Yogurt naturalniy 4x120g", category="Sut mahsulotlari", price=28_000, sale_price=14_000, sale_ends_at=now + timedelta(hours=9), stock_qty=24, reserved_qty=0, unit="dona", market_plus=True, billing_source="subscription", status="active"),
        Product(store_id="s4", name="Issiq tandir non", category="Non va pishiriq", price=6_000, sale_price=3_000, sale_ends_at=now + timedelta(hours=4), stock_qty=40, reserved_qty=0, unit="dona", market_plus=True, billing_source="subscription", status="active"),
        Product(store_id="s5", name="Sut Musaffo 1L", category="Sut mahsulotlari", price=15_000, stock_qty=16, reserved_qty=0, unit="dona", market_plus=False, billing_source="standard", status="active"),
    ])
    db.commit()
    return True
