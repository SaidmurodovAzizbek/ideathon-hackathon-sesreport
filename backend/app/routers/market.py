import random
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import utcnow
from ..models import Product, Reservation, ReservationItem, Store
from ..schemas import ProductOut, ReservationIn, ReservationOut
from ..security import DbDep

router = APIRouter(prefix="/api", tags=["market"])

GRACE_MINUTES = 45


def effective_product_price(product: Product, now) -> int:
    if product.sale_price and 0 < product.sale_price < product.price:
        if product.sale_ends_at is None or product.sale_ends_at > now:
            return product.sale_price
    return product.price


def expire_overdue_reservations(db: Session, now=None) -> int:
    now = now or utcnow()
    stmt = select(Reservation).where(
        Reservation.status.in_(["pending", "ready"]),
        Reservation.expires_at <= now,
    )
    overdue = db.scalars(stmt).all()
    if not overdue:
        return 0
    for res in overdue:
        for item in res.items:
            prd = db.get(Product, item.product_id)
            if prd is not None:
                prd.reserved_qty = max(0, prd.reserved_qty - item.qty)
        res.status = "expired"
        if res.payment_status == "paid":
            res.payment_status = "refunded"
    db.commit()
    return len(overdue)


@router.get("/products", response_model=list[ProductOut])
def list_products(
    db: DbDep,
    store_id: Annotated[str | None, Query(alias="storeId")] = None,
    category: str | None = None,
    market_plus: Annotated[bool | None, Query(alias="marketPlus")] = None,
    discount50: bool = False,
    q: str = "",
):
    expire_overdue_reservations(db)
    now = utcnow()
    stmt = select(Product).where(Product.status == "active")
    if store_id:
        stmt = stmt.where(Product.store_id == store_id)
    if category:
        stmt = stmt.where(Product.category == category)
    if market_plus is not None:
        stmt = stmt.where(Product.market_plus == market_plus)
    if q.strip():
        stmt = stmt.where(Product.name.ilike(f"%{q.strip()}%"))

    items = db.scalars(stmt.order_by(Product.market_plus.desc(), Product.id.desc())).all()
    if discount50:
        items = [
            p
            for p in items
            if p.sale_price
            and (p.sale_ends_at is None or p.sale_ends_at > now)
            and round(100 * (1 - p.sale_price / p.price)) >= 50
        ]
    return items


@router.post("/reservations", response_model=ReservationOut, status_code=201)
def create_reservation(body: ReservationIn, db: DbDep):
    now = utcnow()
    expire_overdue_reservations(db, now)

    store = db.get(Store, body.store_id)
    if store is None:
        raise HTTPException(404, "Do'kon topilmadi")

    if body.pickup_at is not None:
        pickup_at = body.pickup_at.replace(tzinfo=None)
    else:
        try:
            hh, mm = [int(x) for x in body.pickup_slot.split(":")[:2]]
            cand = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
            pickup_at = cand if cand > now else cand + timedelta(days=1)
        except ValueError:
            pickup_at = now + timedelta(hours=1)

    total_amount = 0
    saved_amount = 0
    built_items: list[ReservationItem] = []

    for req_item in body.items:
        product = db.get(Product, req_item.product_id)
        if product is None or product.store_id != body.store_id or product.status != "active":
            raise HTTPException(404, f"Mahsulot topilmadi ({req_item.product_id})")
        if product.available_qty < req_item.qty:
            raise HTTPException(
                409,
                f"'{product.name}' mahsulotidan yetarli qoldiq yo'q (mavjud: {product.available_qty})",
            )
        unit_price = effective_product_price(product, now)
        product.reserved_qty += req_item.qty
        total_amount += unit_price * req_item.qty
        saved_amount += max(0, product.price - unit_price) * req_item.qty
        built_items.append(
            ReservationItem(
                product_id=product.id,
                name=product.name,
                qty=req_item.qty,
                unit=product.unit,
                unit_price=unit_price,
                original_price=product.price,
            )
        )

    code = f"{random.randint(1000, 9999)}"
    reservation = Reservation(
        code=code,
        store_id=body.store_id,
        customer_name=body.customer_name.strip(),
        customer_phone=body.customer_phone.strip(),
        note=body.note.strip(),
        pickup_slot=body.pickup_slot,
        pickup_at=pickup_at,
        expires_at=pickup_at + timedelta(minutes=GRACE_MINUTES),
        total_amount=total_amount,
        saved_amount=saved_amount,
        payment_method=body.payment_method,
        payment_status="paid" if body.payment_method == "online" else "unpaid",
        status="pending",
        items=built_items,
    )
    db.add(reservation)
    db.commit()
    db.refresh(reservation)
    return reservation


@router.get("/reservations/{reservation_id}", response_model=ReservationOut)
def get_reservation(reservation_id: int, db: DbDep):
    expire_overdue_reservations(db)
    res = db.get(Reservation, reservation_id)
    if res is None:
        raise HTTPException(404, "Bron topilmadi")
    return res


@router.post("/reservations/{reservation_id}/pay", response_model=ReservationOut)
def pay_reservation(reservation_id: int, db: DbDep):
    res = db.get(Reservation, reservation_id)
    if res is None:
        raise HTTPException(404, "Bron topilmadi")
    if res.status not in ("pending", "ready"):
        raise HTTPException(409, "Faqat faol bron uchun to'lov qilish mumkin")
    res.payment_method = "online"
    res.payment_status = "paid"
    db.commit()
    return res


@router.post("/reservations/{reservation_id}/extend", response_model=ReservationOut)
def extend_reservation(reservation_id: int, db: DbDep):
    res = db.get(Reservation, reservation_id)
    if res is None:
        raise HTTPException(404, "Bron topilmadi")
    if res.status not in ("pending", "ready"):
        raise HTTPException(409, "Bron faol emas")
    if res.extended:
        raise HTTPException(409, "Bron muddatini faqat bir marta uzaytirish mumkin")
    res.expires_at = res.expires_at + timedelta(minutes=30)
    res.extended = True
    db.commit()
    return res


@router.post("/reservations/{reservation_id}/cancel", response_model=ReservationOut)
def cancel_reservation(reservation_id: int, db: DbDep):
    res = db.get(Reservation, reservation_id)
    if res is None:
        raise HTTPException(404, "Bron topilmadi")
    if res.status not in ("pending", "ready"):
        raise HTTPException(409, "Bron allaqachon yakunlangan")
    for item in res.items:
        prd = db.get(Product, item.product_id)
        if prd is not None:
            prd.reserved_qty = max(0, prd.reserved_qty - item.qty)
    res.status = "cancelled"
    if res.payment_status == "paid":
        res.payment_status = "refunded"
    db.commit()
    return res


@router.post("/reservations/expire-overdue")
def trigger_expire_overdue(db: DbDep) -> dict:
    expired_count = expire_overdue_reservations(db)
    return {"expired": expired_count}
