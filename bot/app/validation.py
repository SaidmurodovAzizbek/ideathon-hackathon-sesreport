import re
from datetime import date, datetime

_DATE = re.compile(r"^\s*(\d{1,2})[./\-\s](\d{1,2})[./\-\s](\d{2,4})\s*$")


def parse_expiry(text: str, today: date | None = None) -> date:
    """'09.12.2026', '9/12/26', '2026-12-09' → date. Muddati o'tmagan bo'lsa ValueError."""
    today = today or date.today()
    text = (text or "").strip()
    d: date | None = None
    try:
        d = datetime.strptime(text, "%Y-%m-%d").date()
    except ValueError:
        m = _DATE.match(text)
        if m:
            dd, mm, yy = (int(x) for x in m.groups())
            if yy < 100:
                yy += 2000
            try:
                d = date(yy, mm, dd)
            except ValueError:
                d = None
    if d is None:
        raise ValueError("Sanani KK.OO.YYYY ko'rinishida yozing, masalan: 09.12.2026")
    if d >= today:
        raise ValueError("Bu sana hali o'tmagan. Faqat muddati o'tgan mahsulot haqida xabar bering.")
    if (today - d).days > 3 * 365:
        raise ValueError("Sana juda eski ko'rinadi — tekshirib qayta yozing.")
    return d


def clean_text(text: str | None, max_len: int = 120) -> str:
    return re.sub(r"\s+", " ", (text or "")).strip()[:max_len]


def overdue_days(expired: date, today: date | None = None) -> int:
    """Yuborish vaqtidagi (bugungi) sana bo'yicha muddat necha kun oldin tugagan."""
    return ((today or date.today()) - expired).days
