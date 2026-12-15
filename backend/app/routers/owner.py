from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select

from ..db import utcnow
from ..models import Promo, Report, Store
from ..schemas import PromoIn, PromoOut, ReplyIn, ReportOut, StoreOut
from ..security import DbDep, owner_store_id
from ..trust import on_promo, on_reply

router = APIRouter(prefix="/api/owner", tags=["owner"])
OwnerStore = Annotated[str, Depends(owner_store_id)]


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


@router.post("/promos", response_model=PromoOut, status_code=201)
def add_promo(body: PromoIn, store_id: OwnerStore, db: DbDep):
    promo = Promo(store_id=store_id, **body.model_dump())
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
