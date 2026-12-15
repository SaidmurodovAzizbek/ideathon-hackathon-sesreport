"""Trust score rules. Kept identical to frontend/src/api/db.ts so the demo and the API agree."""
from .models import Promo, Report, Store

PROMO_BONUS = 2
REPLY_BONUS = 1


def clamp(n: int, lo: int = 0, hi: int = 100) -> int:
    return max(lo, min(hi, n))


def penalty_for(overdue_days: int) -> int:
    return clamp(5 + max(0, overdue_days) // 7, 5, 15)


def grade(trust: int) -> str:
    return "A" if trust >= 85 else "B" if trust >= 70 else "C" if trust >= 50 else "D"


def _shift(store: Store, delta: int) -> None:
    store.trust = clamp(store.trust + delta)
    store.trend += delta


def set_status(store: Store, report: Report, status: str, reason: str | None = None) -> None:
    if report.status == status:
        return
    if report.status == "verified":
        _shift(store, report.penalty)
        store.reports_verified -= 1
    if status == "verified":
        report.penalty = penalty_for(report.overdue_days)
        _shift(store, -report.penalty)
        store.reports_verified += 1
    report.status = status
    report.reject_reason = reason if status == "rejected" else None


def on_reply(store: Store, report: Report) -> None:
    if not report.reply_text:
        _shift(store, REPLY_BONUS)


def on_promo(store: Store, promo: Promo) -> None:
    if not 0 < promo.new_price < promo.old_price:
        raise ValueError("Yangi narx eski narxdan past bo'lishi kerak")
    _shift(store, PROMO_BONUS)
