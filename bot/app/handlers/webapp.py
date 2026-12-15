"""Telegram Web App (`/tg`) ma'lumotini tekshirish. Asosiy yo'l — HTTP endpoint (app/web.py),
`sendData` esa eski/zaxira yo'l sifatida qoldirilgan."""
import json
from html import escape

from aiogram import F, Router
from aiogram.fsm.context import FSMContext
from aiogram.types import Message

from .. import texts as t
from ..antispam import check_limits
from ..geo import find_store
from ..keyboards import cancel_kb
from ..states import ReportFlow
from ..storage import JsonStorage
from ..validation import clean_text, parse_expiry

router = Router(name="webapp")

KINDS = {"supermarket", "minimarket", "bakery", "pharmacy"}


def _coord(v, lo: float, hi: float) -> float | None:
    try:
        f = float(v)
    except (TypeError, ValueError):
        return None
    return f if lo <= f <= hi else None


def parse_payload(raw: str | dict, extra_stores=()) -> dict:
    """Web App ma'lumotini tekshiradi. Xato bo'lsa ValueError.
    Natija: store_id YOKI new_store {name, lat, lng, address, kind} + mahsulot ma'lumoti."""
    if isinstance(raw, str):
        try:
            p = json.loads(raw)
        except json.JSONDecodeError as e:
            raise ValueError("Noto'g'ri ma'lumot") from e
    else:
        p = raw
    if not isinstance(p, dict):
        raise ValueError("Noto'g'ri ma'lumot")

    out: dict = {}
    if isinstance(p.get("newStore"), dict):
        ns = p["newStore"]
        name = clean_text(ns.get("name"), 60)
        lat, lng = _coord(ns.get("lat"), -90, 90), _coord(ns.get("lng"), -180, 180)
        if len(name) < 2:
            raise ValueError("Yangi do'kon nomi yo'q")
        if lat is None or lng is None:
            raise ValueError("Yangi do'kon joylashuvi belgilanmagan")
        out["new_store"] = {
            "name": name,
            "lat": lat,
            "lng": lng,
            "address": clean_text(ns.get("address"), 80),
            "kind": ns.get("kind") if ns.get("kind") in KINDS else "minimarket",
        }
    else:
        store = find_store(str(p.get("storeId", "")), extra_stores)
        if store is None:
            raise ValueError("Do'kon topilmadi")
        out["store_id"] = store["id"]

    product = clean_text(p.get("product"), 80)
    if len(product) < 2:
        raise ValueError("Mahsulot nomi yo'q")
    d = parse_expiry(str(p.get("expiredOn", "")))
    out.update(
        product=product,
        category=clean_text(p.get("category"), 40),
        note=clean_text(p.get("note"), 300),
        expired_on=d.isoformat(),
        lat=_coord(p.get("lat"), -90, 90),
        lng=_coord(p.get("lng"), -180, 180),
    )
    return out


@router.message(F.web_app_data)
async def from_webapp(message: Message, state: FSMContext, db: JsonStorage) -> None:
    """Zaxira: sendData orqali kelgan ma'lumot (rasmsiz) — bot rasmlarni chatda so'raydi."""
    try:
        data = parse_payload(message.web_app_data.data, db.stores)
    except ValueError as e:
        await message.answer(f"⚠️ {e}")
        return
    if "new_store" in data:
        ns = data.pop("new_store")
        store = await db.add_store(ns["name"], ns["lat"], ns["lng"], ns["address"], ns["kind"], by=message.from_user.id)
        data["store_id"] = store["id"]
    if err := check_limits(db.reports, message.from_user.id, data["store_id"]):
        await message.answer(f"⚠️ {err}")
        return
    await state.clear()
    await state.update_data(**data, from_webapp=True)
    await state.set_state(ReportFlow.photo_product)
    store = find_store(data["store_id"], db.stores)
    await message.answer(
        f"🗺 Web App'dan qabul qilindi: <b>{escape(data['product'])}</b> — {escape(store['name'])}.\nEndi 2 ta rasm kerak.",
        reply_markup=cancel_kb(),
    )
    await message.answer(t.ASK_PHOTO_PRODUCT)
