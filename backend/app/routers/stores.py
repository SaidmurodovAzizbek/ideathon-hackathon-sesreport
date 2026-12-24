import math
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import or_, select

from ..db import utcnow
from ..models import Product, Promo, Report, Store
from ..schemas import ProductOut, PromoOut, ReportOut, StoreNear, StoreOut
from ..security import DbDep
from ..trust import grade

router = APIRouter(prefix="/api/stores", tags=["stores"])


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def get_store(db, store_id: str) -> Store:
    store = db.get(Store, store_id)
    if store is None:
        raise HTTPException(404, "Do'kon topilmadi")
    return store


@router.get("", response_model=list[StoreNear])
def list_stores(
    db: DbDep,
    q: str = "",
    grades: Annotated[list[str] | None, Query(alias="grade")] = None,
    lat: float | None = None,
    lng: float | None = None,
    radius_km: Annotated[float, Query(alias="radiusKm", gt=0, le=50)] = 5,
):
    stmt = select(Store)
    if q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Store.name.ilike(like), Store.address.ilike(like), Store.district.ilike(like)))
    out = [StoreNear.model_validate(s) for s in db.scalars(stmt)]
    if grades:
        out = [s for s in out if grade(s.trust) in grades]
    if lat is None or lng is None:
        return sorted(out, key=lambda s: -s.trust)
    for s in out:
        s.distance_km = round(haversine_km(lat, lng, s.lat, s.lng), 3)
    return sorted((s for s in out if s.distance_km <= radius_km), key=lambda s: s.distance_km)


@router.get("/{store_id}", response_model=StoreOut)
def store_detail(store_id: str, db: DbDep):
    return get_store(db, store_id)


@router.get("/{store_id}/reports", response_model=list[ReportOut])
def store_reports(store_id: str, db: DbDep):
    get_store(db, store_id)
    return db.scalars(select(Report).where(Report.store_id == store_id).order_by(Report.reported_at.desc())).all()


@router.get("/{store_id}/promos", response_model=list[PromoOut])
def store_promos(store_id: str, db: DbDep):
    get_store(db, store_id)
    stmt = (
        select(Promo)
        .where(Promo.store_id == store_id, Promo.ends_at > utcnow(), Promo.paused_by_sub.is_(False))
        .order_by(Promo.ends_at)
    )
    return db.scalars(stmt).all()


@router.get("/{store_id}/products", response_model=list[ProductOut])
def store_products(store_id: str, db: DbDep):
    get_store(db, store_id)
    stmt = (
        select(Product)
        .where(Product.store_id == store_id, Product.status == "active")
        .order_by(Product.market_plus.desc(), Product.id.desc())
    )
    return db.scalars(stmt).all()
