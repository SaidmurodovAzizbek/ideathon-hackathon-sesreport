from datetime import date, datetime

import pytest

from app.models import Promo, Report, Store
from app.trust import grade, on_promo, penalty_for, set_status


def store(trust=50):
    return Store(id="s", name="S", lat=0, lng=0, trust=trust, trend=0, reports_verified=0)


def report(expired=date(2026, 12, 1)):
    return Report(status="pending", expired_on=expired, reported_at=datetime(2026, 12, 15), penalty=0)


@pytest.mark.parametrize(("days", "pen"), [(-3, 5), (0, 5), (6, 5), (7, 6), (14, 7), (200, 15)])
def test_penalty_matches_frontend(days, pen):
    assert penalty_for(days) == pen


def test_grades():
    assert [grade(t) for t in (85, 84, 70, 69, 50, 49)] == ["A", "B", "B", "C", "C", "D"]


def test_verify_then_reject_restores_trust():
    s, r = store(), report()
    set_status(s, r, "verified")
    assert (s.trust, s.reports_verified, r.penalty) == (43, 1, 7)
    set_status(s, r, "rejected", "Rasm aniq emas")
    assert (s.trust, s.trend, s.reports_verified, r.reject_reason) == (50, 0, 0, "Rasm aniq emas")


def test_trust_is_clamped():
    s = store(trust=3)
    set_status(s, report(), "verified")
    assert s.trust == 0


def test_promo_price_must_drop():
    with pytest.raises(ValueError):
        on_promo(store(), Promo(old_price=100, new_price=100))
