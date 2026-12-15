from datetime import date
from html import escape

from aiogram import Bot, F, Router
from aiogram.filters import Command, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, Message, ReplyKeyboardRemove

from .. import texts as t
from ..antispam import check_limits, is_duplicate_photo
from ..config import Settings
from ..geo import find_store, fmt_km, grade, nearest
from ..keyboards import cancel_kb, confirm_kb, location_kb, main_menu, stores_kb
from ..states import ReportFlow
from ..storage import JsonStorage
from ..validation import clean_text, parse_expiry
from .admin import notify_admins

router = Router(name="report")


def summary(data: dict) -> str:
    store = find_store(data["store_id"]) or {"name": "?", "address": ""}
    d = date.fromisoformat(data["expired_on"])
    lines = [
        "🧾 <b>Xabarni tekshiring</b>",
        f"🏪 {escape(store['name'])} — {escape(store['address'])}",
        f"📦 {escape(data['product'])}" + (f" ({escape(data['category'])})" if data.get("category") else ""),
        f"📅 Yaroqli edi: <b>{d:%d.%m.%Y}</b> ({(date.today() - d).days} kun o'tgan)",
    ]
    if data.get("note"):
        lines.append(f"💬 {escape(data['note'])}")
    lines.append("🖼 Rasmlar: 2 ta")
    return "\n".join(lines)


@router.message(Command("report"))
@router.message(F.text == t.BTN_REPORT)
async def begin(message: Message, state: FSMContext) -> None:
    await state.clear()
    await state.set_state(ReportFlow.location)
    await message.answer(t.ASK_LOCATION, reply_markup=location_kb())


@router.message(ReportFlow.location, F.location)
async def got_location(message: Message, state: FSMContext) -> None:
    loc = message.location
    pairs = nearest(loc.latitude, loc.longitude)
    await state.update_data(lat=loc.latitude, lng=loc.longitude)
    await state.set_state(ReportFlow.store)
    await message.answer("Lokatsiya qabul qilindi ✅", reply_markup=cancel_kb())
    await message.answer(t.ASK_STORE, reply_markup=stores_kb(pairs))


@router.message(ReportFlow.location)
async def need_location(message: Message) -> None:
    await message.answer("Pastdagi «📍 Lokatsiyani yuborish» tugmasini bosing.", reply_markup=location_kb())


@router.callback_query(ReportFlow.store, F.data.startswith("store:"))
async def chose_store(cb: CallbackQuery, state: FSMContext, db: JsonStorage) -> None:
    store = find_store(cb.data.split(":", 1)[1])
    if store is None:
        await cb.answer("Do'kon topilmadi", show_alert=True)
        return
    if err := check_limits(db.reports, cb.from_user.id, store["id"]):
        await cb.answer(err, show_alert=True)
        return
    await state.update_data(store_id=store["id"])
    await state.set_state(ReportFlow.photo_product)
    await cb.message.edit_text(f"🏪 <b>{escape(store['name'])}</b> [{grade(store['trust'])}] tanlandi.")
    await cb.message.answer(t.ASK_PHOTO_PRODUCT)
    await cb.answer()


async def _take_photo(message: Message, state: FSMContext, db: JsonStorage) -> str | None:
    if not message.photo:
        await message.answer(t.NEED_PHOTO)
        return None
    ph = message.photo[-1]
    data = await state.get_data()
    if is_duplicate_photo(db.reports, ph.file_unique_id) or ph.file_unique_id in data.get("photo_uids", []):
        await message.answer(t.DUP_PHOTO)
        return None
    await state.update_data(
        photos=[*data.get("photos", []), ph.file_id],
        photo_uids=[*data.get("photo_uids", []), ph.file_unique_id],
    )
    return ph.file_id


@router.message(ReportFlow.photo_product)
async def photo_product(message: Message, state: FSMContext, db: JsonStorage) -> None:
    if await _take_photo(message, state, db):
        await state.set_state(ReportFlow.photo_date)
        await message.answer(t.ASK_PHOTO_DATE)


@router.message(ReportFlow.photo_date)
async def photo_date(message: Message, state: FSMContext, db: JsonStorage) -> None:
    if not await _take_photo(message, state, db):
        return
    data = await state.get_data()
    if data.get("product") and data.get("expired_on"):  # Web App'dan kelgan — ma'lumot tayyor
        await _ask_confirm(message, state)
    else:
        await state.set_state(ReportFlow.product)
        await message.answer(t.ASK_PRODUCT)


@router.message(ReportFlow.product, F.text)
async def product(message: Message, state: FSMContext) -> None:
    name = clean_text(message.text, 80)
    if len(name) < 2:
        await message.answer(t.ASK_PRODUCT)
        return
    await state.update_data(product=name)
    await state.set_state(ReportFlow.expiry)
    await message.answer(t.ASK_EXPIRY)


@router.message(ReportFlow.expiry, F.text)
async def expiry(message: Message, state: FSMContext) -> None:
    try:
        d = parse_expiry(message.text)
    except ValueError as e:
        await message.answer(f"⚠️ {e}")
        return
    await state.update_data(expired_on=d.isoformat())
    await _ask_confirm(message, state)


async def _ask_confirm(message: Message, state: FSMContext) -> None:
    await state.set_state(ReportFlow.confirm)
    data = await state.get_data()
    await message.answer("Deyarli tayyor!", reply_markup=ReplyKeyboardRemove())
    await message.answer(summary(data), reply_markup=confirm_kb())


@router.callback_query(ReportFlow.confirm, F.data == "confirm:send")
async def send(cb: CallbackQuery, state: FSMContext, db: JsonStorage, bot: Bot, settings: Settings) -> None:
    data = await state.get_data()
    if err := check_limits(db.reports, cb.from_user.id, data["store_id"]):
        await cb.answer(err, show_alert=True)
        return
    rec = await db.add_report(
        {
            "user_id": cb.from_user.id,
            "user_name": cb.from_user.full_name,
            "store_id": data["store_id"],
            "product": data["product"],
            "category": data.get("category", ""),
            "expired_on": data["expired_on"],
            "note": data.get("note", ""),
            "photos": data["photos"],
            "photo_uids": data["photo_uids"],
            "source": "webapp" if data.get("from_webapp") else "telegram",
        }
    )
    await state.clear()
    await cb.message.edit_reply_markup(reply_markup=None)
    await cb.message.answer(t.SENT.format(id=rec["id"]), reply_markup=main_menu(settings))
    await cb.answer("Yuborildi ✅")
    await notify_admins(bot, settings, rec)


@router.callback_query(ReportFlow.confirm, F.data == "confirm:restart")
async def restart(cb: CallbackQuery, state: FSMContext) -> None:
    await cb.message.edit_reply_markup(reply_markup=None)
    await cb.answer()
    await begin(cb.message, state)


@router.callback_query(F.data == "confirm:cancel")
async def cancel_cb(cb: CallbackQuery, state: FSMContext, settings: Settings) -> None:
    await state.clear()
    await cb.message.edit_reply_markup(reply_markup=None)
    await cb.message.answer(t.CANCELLED, reply_markup=main_menu(settings))
    await cb.answer()


@router.message(StateFilter(ReportFlow.product, ReportFlow.expiry))
async def need_text(message: Message) -> None:
    await message.answer("Matn ko'rinishida yozing.")


__all__ = ["router", "summary", "fmt_km"]
