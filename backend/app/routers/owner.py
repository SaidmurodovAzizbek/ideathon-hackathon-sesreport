from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select

from ..db import utcnow
from ..models import Product, Promo, Report, Reservation, Store, Subscription
from ..schemas import (
    CompleteReservationIn,
    ProductIn,
    ProductOut,
    ProductPatch,
    PromoIn,
    PromoOut,
    ReplyIn,
    ReportOut,
    ReservationOut,
    StoreOut,
    SubscriptionOut,
)
from ..security import DbDep, owner_store_id
from ..trust import on_promo, on_reply
from .market import expire_overdue_reservations

router = APIRouter(prefix="/api/owner", tags=["owner"])
OwnerStore = Annotated[str, Depends(owner_store_id)]

FREE_PRODUCT_LIMIT = 5
SUBSCRIPTION_PRICE = 149_000


def active_subscription(db, store_id: str) -> Subscription | None:
    sub = db.scalar(select(Subscription).where(Subscription.store_id == store_id))
    if sub and sub.status == "active" and sub.ends_at > utcnow():
        return sub
    return None


@router.get("/store", response_model=StoreOut)
def my_store(store_id: OwnerStore, db: DbDep):
    return db.get(Store, store_id)


@router.get("/reports", response_model=list[ReportOut])
def my_reports(store_id: OwnerStore, db: DbDep):
    stmt = select(Report).where(Report.store_id == store_id, Report.status != "rejected")
    return db.scalars(stmt.order_by(Report.reported_at.desc())).all()


@router.post("/reports/{report_id}/reply", response_model=ReportOut)
def reply(report_id: int, body: ReplyIn, store_id: OwnerStore, db: DbDep):
    report = db.get(Report, report_id)
    if report is None or report.store_id != store_id:
        raise HTTPException(404, "Shikoyat topilmadi")
    on_reply(db.get(Store, store_id), report)
    report.reply_text, report.reply_at = body.text.strip(), utcnow()
    db.commit()
    return report


@router.get("/subscription", response_model=SubscriptionOut | None)
def get_my_subscription(store_id: OwnerStore, db: DbDep):
    return db.scalar(select(Subscription).where(Subscription.store_id == store_id))


@router.post("/subscription", response_model=SubscriptionOut, status_code=201)
def activate_subscription(store_id: OwnerStore, db: DbDep):
    now = utcnow()
    sub = db.scalar(select(Subscription).where(Subscription.store_id == store_id))
    if sub is None:
        sub = Subscription(
            store_id=store_id,
            plan="monthly_pro",
            price_paid=SUBSCRIPTION_PRICE,
            starts_at=now,
            ends_at=now + timedelta(days=30),
            status="active",
        )
        db.add(sub)
    else:
        sub.starts_at = now
        sub.ends_at = now + timedelta(days=30)
        sub.status = "active"

    for p in db.scalars(select(Product).where(Product.store_id == store_id, Product.status == "paused_limit")):
        p.status = "active"
    for pr in db.scalars(select(Promo).where(Promo.store_id == store_id, Promo.paused_by_sub.is_(True))):
        pr.paused_by_sub = False
    db.commit()
    return sub


@router.post("/subscription/expire", response_model=SubscriptionOut)
def expire_my_subscription(store_id: OwnerStore, db: DbDep):
    sub = db.scalar(select(Subscription).where(Subscription.store_id == store_id))
    if sub is None:
        raise HTTPException(404, "Obuna topilmadi")
    sub.status = "expired"
    sub.ends_at = utcnow()

    products = db.scalars(
        select(Product).where(Product.store_id == store_id).order_by(Product.id.desc())
    ).all()
    kept = 0
    for p in products:
        if p.billing_source == "subscription" and p.sale_price and round(100 * (1 - p.sale_price / p.price)) >= 50:
            p.sale_price = None
            p.sale_ends_at = None
            p.billing_source = "standard"
            p.market_plus = False
        if p.status == "active":
            kept += 1
            if kept > FREE_PRODUCT_LIMIT:
                p.status = "paused_limit"

    for pr in db.scalars(select(Promo).where(Promo.store_id == store_id)):
        if pr.billing_source == "subscription" and round(100 * (1 - pr.new_price / pr.old_price)) >= 50:
            pr.paused_by_sub = True
            pr.market_plus = False

    db.commit()
    return sub


@router.get("/products", response_model=list[ProductOut])
def my_products(store_id: OwnerStore, db: DbDep):
    stmt = select(Product).where(Product.store_id == store_id).order_by(Product.id.desc())
    return db.scalars(stmt).all()


@router.post("/products", response_model=ProductOut, status_code=201)
def add_product(body: ProductIn, store_id: OwnerStore, db: DbDep):
    if body.sale_price is not None and body.sale_price >= body.price:
        raise HTTPException(422, "Aksiya narxi asosiy narxdan past bo'lishi kerak")

    sub = active_subscription(db, store_id)
    active_count = db.scalar(
        select(func.count()).select_from(Product).where(Product.store_id == store_id, Product.status == "active")
    ) or 0

    if sub is None and active_count >= FREE_PRODUCT_LIMIT:
        raise HTTPException(
            402,
            f"Obunasiz rejimda {FREE_PRODUCT_LIMIT} ta bepul mahsulot limiti to'ldi. Oylik obunani faollashtiring.",
        )

    discount = round(100 * (1 - body.sale_price / body.price)) if body.sale_price else 0
    if discount >= 50:
        if sub is not None:
            billing_source = "subscription"
        elif body.pay_per_post_paid:
            billing_source = "pay_per_post"
        else:
            raise HTTPException(
                402,
                "50% chegirmali aksiya e'lon qilish uchun bir martalik to'lov (payPerPostPaid) yoki oylik obuna talab qilinadi.",
            )
    else:
        billing_source = "subscription" if sub is not None else "standard"

    now = utcnow()
    product = Product(
        store_id=store_id,
        name=body.name.strip(),
        category=body.category.strip(),
        price=body.price,
        sale_price=body.sale_price,
        sale_ends_at=(now + timedelta(hours=body.sale_hours)) if body.sale_price else None,
        stock_qty=body.stock_qty,
        reserved_qty=0,
        unit=body.unit,
        market_plus=body.market_plus,
        billing_source=billing_source,
        status="active",
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.patch("/products/{product_id}", response_model=ProductOut)
def patch_product(product_id: int, body: ProductPatch, store_id: OwnerStore, db: DbDep):
    product = db.get(Product, product_id)
    if product is None or product.store_id != store_id:
        raise HTTPException(404, "Mahsulot topilmadi")
    if body.stock_qty is not None:
        if body.stock_qty < product.reserved_qty:
            raise HTTPException(409, f"Qoldiq faol bronlardagi miqdordan ({product.reserved_qty}) kam bo'la olmaydi")
        product.stock_qty = body.stock_qty
    if body.market_plus is not None:
        product.market_plus = body.market_plus
    db.commit()
    return product


@router.delete("/products/{product_id}", status_code=204)
def delete_product(product_id: int, store_id: OwnerStore, db: DbDep):
    product = db.get(Product, product_id)
    if product is None or product.store_id != store_id:
        raise HTTPException(404, "Mahsulot topilmadi")
    if product.reserved_qty > 0:
        raise HTTPException(409, "Faol bronga biriktirilgan mahsulotni o'chirib bo'lmaydi")
    db.delete(product)
    db.commit()


@router.get("/reservations", response_model=list[ReservationOut])
def my_reservations(store_id: OwnerStore, db: DbDep):
    expire_overdue_reservations(db)
    stmt = select(Reservation).where(Reservation.store_id == store_id).order_by(Reservation.created_at.desc())
    return db.scalars(stmt).all()


@router.post("/reservations/{reservation_id}/ready", response_model=ReservationOut)
def mark_ready(reservation_id: int, store_id: OwnerStore, db: DbDep):
    res = db.get(Reservation, reservation_id)
    if res is None or res.store_id != store_id:
        raise HTTPException(404, "Bron topilmadi")
    if res.status != "pending":
        raise HTTPException(409, "Faqat kutilayotgan bronni 'Tayyor' holatiga o'tkazish mumkin")
    res.status = "ready"
    db.commit()
    return res


@router.post("/reservations/{reservation_id}/complete", response_model=ReservationOut)
def complete_reservation(
    reservation_id: int,
    store_id: OwnerStore,
    db: DbDep,
    body: CompleteReservationIn | None = None,
):
    res = db.get(Reservation, reservation_id)
    if res is None or res.store_id != store_id:
        raise HTTPException(404, "Bron topilmadi")
    if res.status not in ("pending", "ready"):
        raise HTTPException(409, "Bron allaqachon yakunlangan")
    if body and body.code and body.code.strip() != res.code:
        raise HTTPException(422, "PIN-kod noto'g'ri")

    for item in res.items:
        prd = db.get(Product, item.product_id)
        if prd is not None:
            prd.stock_qty = max(0, prd.stock_qty - item.qty)
            prd.reserved_qty = max(0, prd.reserved_qty - item.qty)

    res.status = "completed"
    res.payment_status = "paid"
    db.commit()
    return res


@router.post("/promos", response_model=PromoOut, status_code=201)
def add_promo(body: PromoIn, store_id: OwnerStore, db: DbDep):
    data = body.model_dump()
    pay_per_post_paid = data.pop("pay_per_post_paid", False)

    if body.new_price >= body.old_price:
        raise HTTPException(422, "Aksiya narxi eski narxdan past bo'lishi kerak")

    discount = round(100 * (1 - body.new_price / body.old_price))
    sub = active_subscription(db, store_id)
    if discount >= 50:
        if sub is not None:
            billing_source = "subscription"
        elif pay_per_post_paid:
            billing_source = "pay_per_post"
        else:
            raise HTTPException(
                402,
                "50% chegirmali aksiya joylashtirish uchun bir martalik to'lov yoki oylik obuna talab qilinadi",
            )
    else:
        billing_source = "subscription" if sub is not None else "standard"

    promo = Promo(store_id=store_id, billing_source=billing_source, **data)
    promo.ends_at = promo.ends_at.replace(tzinfo=None)
    if promo.ends_at <= utcnow():
        raise HTTPException(422, "Aksiya tugash vaqti kelajakda bo'lishi kerak")
    try:
        on_promo(db.get(Store, store_id), promo)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    db.add(promo)
    db.commit()
    return promo


@router.delete("/promos/{promo_id}", status_code=204)
def remove_promo(promo_id: int, store_id: OwnerStore, db: DbDep):
    promo = db.get(Promo, promo_id)
    if promo is None or promo.store_id != store_id:
        raise HTTPException(404, "Aksiya topilmadi")
    db.delete(promo)
    db.commit()
