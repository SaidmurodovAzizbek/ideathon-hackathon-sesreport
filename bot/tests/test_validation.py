from datetime import date

import pytest

from app.validation import clean_text, overdue_days, parse_expiry

TODAY = date(2026, 12, 15)


@pytest.mark.parametrize("text", ["09.12.2026", "9/12/26", "2026-12-09", "09-12-2026", " 09.12.2026 "])
def test_parse_formats(text):
    assert parse_expiry(text, TODAY) == date(2026, 12, 9)


@pytest.mark.parametrize("text", ["15.12.2026", "01.01.2027"])
def test_not_expired_rejected(text):
    with pytest.raises(ValueError, match="o'tmagan"):
        parse_expiry(text, TODAY)


@pytest.mark.parametrize("text", ["", "kecha", "32.01.2026", "12.13.2026"])
def test_garbage_rejected(text):
    with pytest.raises(ValueError):
        parse_expiry(text, TODAY)


def test_too_old():
    with pytest.raises(ValueError, match="eski"):
        parse_expiry("01.01.2020", TODAY)


def test_clean_text():
    assert clean_text("  Qatiq \n  1L  ") == "Qatiq 1L"
    assert len(clean_text("x" * 500, 80)) == 80
    assert clean_text(None) == ""


def test_overdue_days_counts_from_today():
    assert overdue_days(date(2026, 12, 3), TODAY) == 12
    assert overdue_days(date(2026, 12, 14), TODAY) == 1
