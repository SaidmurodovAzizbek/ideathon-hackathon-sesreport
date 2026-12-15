"""Telegram Web App (`/tg` sahifasi) `sendData` orqali yuborgan shikoyat ma'lumotini qabul qilish."""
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


def parse_payload(raw: str) -> dict:
    """Web App ma'lumotini tekshiradi. Xato bo'lsa ValueError."""
    try:
        p = json.loads(raw)
    except json.JSONDecodeError as e:
        raise ValueError("Noto'g'ri ma'lumot") from e
    if not isinstance(p, dict) or p.get("t") != "report":
        raise ValueError("Noma'lum so'rov")
    store = find_store(str(p.get("storeId", "")))
    if store is None:
        raise ValueError("Do'kon topilmadi")
    product = clean_text(p.get("product"), 80)
    if len(product) < 2:
        raise ValueError("Mahsulot nomi yo'q")
    d = parse_expiry(str(p.get("expiredOn", "")))
    return {
        "store_id": store["id"],
        "product": product,
        "category": clean_text(p.get("category"), 40),
        "note": clean_text(p.get("note"), 300),
        "expired_on": d.isoformat(),
    }


@router.message(F.web_app_data)
async def from_webapp(message: Message, state: FSMContext, db: JsonStorage) -> None:
    try:
        data = parse_payload(message.web_app_data.data)
    except ValueError as e:
        await message.answer(f"⚠️ {e}")
        return
    if err := check_limits(db.reports, message.from_user.id, data["store_id"]):
        await message.answer(f"⚠️ {err}")
        return
    await state.clear()
    await state.update_data(**data, from_webapp=True)
    await state.set_state(ReportFlow.photo_product)
    store = find_store(data["store_id"])
    await message.answer(
        f"🗺 Web App'dan qabul qilindi: <b>{escape(data['product'])}</b> — {escape(store['name'])}.\n"
        "Endi 2 ta rasm kerak.",
        reply_markup=cancel_kb(),
    )
    await message.answer(t.ASK_PHOTO_PRODUCT)
