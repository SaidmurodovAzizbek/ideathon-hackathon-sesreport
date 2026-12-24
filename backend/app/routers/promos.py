from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import select

from ..db import utcnow
from ..models import Promo
from ..schemas import PromoOut
from ..security import DbDep

router = APIRouter(prefix="/api/promos", tags=["promos"])


@router.get("", response_model=list[PromoOut])
def active_promos(db: DbDep, store_id: Annotated[str | None, Query(alias="storeId")] = None):
    stmt = select(Promo).where(Promo.ends_at > utcnow(), Promo.paused_by_sub.is_(False))
    if store_id:
        stmt = stmt.where(Promo.store_id == store_id)
    return db.scalars(stmt.order_by(Promo.ends_at)).all()
