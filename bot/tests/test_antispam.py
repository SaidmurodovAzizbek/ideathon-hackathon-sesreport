from types import SimpleNamespace

from app.antispam import PER_USER_PER_DAY, ThrottlingMiddleware, check_limits, is_duplicate_photo

NOW = 1_000_000.0


def rep(user=1, store="s1", ago=60, status="pending", uids=()):
    return {"user_id": user, "store_id": store, "created_at": NOW - ago, "status": status, "photo_uids": list(uids)}


def test_first_report_allowed():
    assert check_limits([], 1, "s1", NOW) is None


def test_same_store_same_day_blocked():
    assert "bugun" in check_limits([rep()], 1, "s1", NOW)


def test_same_store_next_day_allowed():
    assert check_limits([rep(ago=90_000)], 1, "s1", NOW) is None


def test_rejected_reports_do_not_count():
    assert check_limits([rep(status="rejected")], 1, "s1", NOW) is None


def test_other_users_do_not_count():
    assert check_limits([rep(user=2)], 1, "s1", NOW) is None


def test_daily_total_limit():
    reports = [rep(store=f"s{i}") for i in range(PER_USER_PER_DAY)]
    assert "limit" in check_limits(reports, 1, "s99", NOW).lower()


def test_duplicate_photo():
    reports = [rep(uids=["AAA", "BBB"])]
    assert is_duplicate_photo(reports, "BBB")
    assert not is_duplicate_photo(reports, "CCC")


class FakeClock:
    def __init__(self):
        self.t = 100.0

    def __call__(self):
        return self.t


async def test_throttling_drops_fast_messages():
    clock = FakeClock()
    mw = ThrottlingMiddleware(rate=1.0, clock=clock)
    calls = []

    async def handler(event, data):
        calls.append(event)
        return "ok"

    event = SimpleNamespace(from_user=SimpleNamespace(id=7))  # Message emas — ogohlantirish yuborilmaydi
    assert await mw(handler, event, {}) == "ok"
    clock.t += 0.2
    assert await mw(handler, event, {}) is None  # juda tez
    clock.t += 1.5
    assert await mw(handler, event, {}) == "ok"
    assert len(calls) == 2


async def test_throttling_is_per_user():
    clock = FakeClock()
    mw = ThrottlingMiddleware(rate=1.0, clock=clock)

    async def handler(event, data):
        return "ok"

    a = SimpleNamespace(from_user=SimpleNamespace(id=1))
    b = SimpleNamespace(from_user=SimpleNamespace(id=2))
    assert await mw(handler, a, {}) == "ok"
    assert await mw(handler, b, {}) == "ok"
