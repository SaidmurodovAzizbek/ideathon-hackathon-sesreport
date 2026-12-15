from collections import Counter

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select

from ..db import utcnow
from ..models import Promo, Report, Store
from ..schemas import OwnerTokenOut, RejectIn, ReportOut, Stats
from ..security import DbDep, issue_owner_token, require_admin
from ..seed import seed_demo
from ..trust import grade, set_status

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)])


def _decide(db, report_id: int, status: str, reason: str | None = None) -> Report:
    report = db.get(Report, report_id)
    if report is None:
        raise HTTPException(404, "Shikoyat topilmadi")
    set_status(db.get(Store, report.store_id), report, status, reason)
    db.commit()
    return report


@router.get("/queue", response_model=list[ReportOut])
def queue(db: DbDep):
    return db.scalars(select(Report).where(Report.status == "pending").order_by(Report.reported_at)).all()


@router.post("/reports/{report_id}/verify", response_model=ReportOut)
def verify(report_id: int, db: DbDep):
    return _decide(db, report_id, "verified")


@router.post("/reports/{report_id}/reject", response_model=ReportOut)
def reject(report_id: int, body: RejectIn, db: DbDep):
    return _decide(db, report_id, "rejected", body.reason.strip())


@router.post("/stores/{store_id}/owner-token", response_model=OwnerTokenOut, status_code=201)
def owner_token(store_id: str, db: DbDep):
    if db.get(Store, store_id) is None:
        raise HTTPException(404, "Do'kon topilmadi")
    token = issue_owner_token(db, store_id)
    db.commit()
    return {"store_id": store_id, "token": token}


@router.get("/stats", response_model=Stats)
def stats(db: DbDep):
    by_status = dict(db.execute(select(Report.status, func.count()).group_by(Report.status)).all())
    trusts = db.scalars(select(Store.trust)).all()
    return {
        "stores": len(trusts),
        "reports": sum(by_status.values()),
        "pending": by_status.get("pending", 0),
        "verified": by_status.get("verified", 0),
        "rejected": by_status.get("rejected", 0),
        "active_promos": db.scalar(select(func.count()).select_from(Promo).where(Promo.ends_at > utcnow())),
        "by_grade": {g: Counter(map(grade, trusts)).get(g, 0) for g in "ABCD"},
    }


@router.post("/reset-demo", status_code=204)
def reset_demo(db: DbDep):
    seed_demo(db, force=True)
