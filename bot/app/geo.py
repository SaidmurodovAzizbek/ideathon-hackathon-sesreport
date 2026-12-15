"""Do'konlar ro'yxati va masofa hisoblash (demo: JSON; keyin PostGIS)."""
import json
import math
from functools import lru_cache
from pathlib import Path

STORES_FILE = Path(__file__).parent / "data" / "stores.json"


@lru_cache
def load_stores() -> tuple[dict, ...]:
    return tuple(json.loads(STORES_FILE.read_text(encoding="utf-8")))


def all_stores(extra=()) -> tuple[dict, ...]:
    """Demo do'konlar + foydalanuvchilar qo'shgan yangi do'konlar."""
    return (*load_stores(), *extra)


def find_store(store_id: str, extra=()) -> dict | None:
    return next((s for s in all_stores(extra) if s["id"] == store_id), None)


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def nearest(lat: float, lng: float, limit: int = 6, max_km: float = 5.0, stores=None) -> list[tuple[dict, float]]:
    stores = load_stores() if stores is None else stores
    pairs = sorted(((s, haversine_km(lat, lng, s["lat"], s["lng"])) for s in stores), key=lambda p: p[1])
    close = [p for p in pairs if p[1] <= max_km]
    # yaqinda hech narsa bo'lmasa ham eng yaqinlarini ko'rsatamiz (demo do'konlar Buxoroda)
    return (close or pairs)[:limit]


def fmt_km(km: float) -> str:
    return f"{round(km * 1000)} m" if km < 1 else f"{km:.1f} km"


def grade(score: int) -> str:
    return "A" if score >= 85 else "B" if score >= 70 else "C" if score >= 50 else "D"
