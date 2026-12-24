from datetime import date
from html import escape

from aiogram import Bot, F, Router
from aiogram.filters import Command, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, Message, ReplyKeyboardRemove

from .. import texts as t
from ..antispam import check_limits, is_duplicate_photo
from ..config import Settings
from ..geo import all_stores, find_store, grade, nearest
from ..keyboards import cancel_kb, confirm_kb, location_kb, main_menu, stores_kb
from ..states import ReportFlow
from ..storage import JsonStorage
from ..validation import clean_text, overdue_days, parse_expiry
from .admin import notify_admins

router = Router(name="report")


def summary(data: dict, extra=()) -> str:
    ns = data.get("new_store")
    store = ns or find_store(data["store_id"], extra) or {"name": "?", "address": ""}
    d = date.fromisoformat(data["expired_on"])
    lines = [
        "🧾 <b>Xabarni tekshiring</b>",
        f"🏪 {escape(store['name'])}" + (" (yangi do'kon, joylashuvingiz bo'yicha)" if ns else f" — {escape(store['address'])}"),
        f"📦 {escape(data['product'])}" + (f" ({escape(data['category'])})" if data.get("category") else ""),
        f"📅 Yaroqli edi: <b>{d:%d.%m.%Y}</b> — yuborish vaqtida <b>{overdue_days(d)} kun</b> o'tgan",
    ]
    if data.get("note"):
        lines.append(f"💬 {escape(data['note'])}")
    lines.append("🖼 Rasmlar: 2 ta · 🎥 Jonli video: 1 ta")
    return "\n".join(lines)


@router.message(Command("report"))
@router.message(F.text == t.BTN_REPORT)
async def begin(message: Message, state: FSMContext) -> None:
    await state.clear()
    await state.set_state(ReportFlow.location)
    await message.answer(t.ASK_LOCATION, reply_markup=location_kb())


@router.message(ReportFlow.location, F.location)
async def got_location(message: Message, state: FSMContext, db: JsonStorage) -> None:
    loc = message.location
    pairs = nearest(loc.latitude, loc.longitude, stores=all_stores(db.stores))
    await state.update_data(lat=loc.latitude, lng=loc.longitude)
    await state.set_state(ReportFlow.store)
    await message.answer("Lokatsiya qabul qilindi ✅", reply_markup=cancel_kb())
    await message.answer(t.ASK_STORE, reply_markup=stores_kb(pairs))


@router.message(ReportFlow.location)
async def need_location(message: Message) -> None:
    await message.answer("Pastdagi «📍 Lokatsiyani yuborish» tugmasini bosing.", reply_markup=location_kb())


@router.callback_query(ReportFlow.store, F.data == "store:new")
async def new_store(cb: CallbackQuery, state: FSMContext) -> None:
    await state.set_state(ReportFlow.new_store)
    await cb.message.edit_reply_markup(reply_markup=None)
    await cb.message.answer(t.ASK_NEW_STORE)
    await cb.answer()


@router.message(ReportFlow.new_store, F.text)
async def new_store_name(message: Message, state: FSMContext, db: JsonStorage) -> None:
    name = clean_text(message.text, 60)
    if len(name) < 2:
        await message.answer(t.ASK_NEW_STORE)
        return
    data = await state.get_data()
    key = f"new:{name.lower()}"
    if err := check_limits(db.reports, message.from_user.id, key):
        await message.answer(f"⚠️ {err}")
        return
    # create the store only on submit so abandoned flows leave nothing behind
    await state.update_data(new_store={"name": name, "lat": data["lat"], "lng": data["lng"], "address": "", "kind": "minimarket"}, store_id=key)
    await state.set_state(ReportFlow.photo_product)
    await message.answer(f"🏪 <b>{escape(name)}</b> — yangi do'kon sifatida joylashuvingizda belgilandi 📍")
    await message.answer(t.ASK_PHOTO_PRODUCT)


@router.callback_query(ReportFlow.store, F.data.startswith("store:"))
async def chose_store(cb: CallbackQuery, state: FSMContext, db: JsonStorage) -> None:
    store = find_store(cb.data.split(":", 1)[1], db.stores)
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
    if message.forward_origin is not None:
        await message.answer("⚠️ Uzatilgan (forward) rasm qabul qilinmaydi — hozir o'zingiz suratga oling.")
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
    await state.set_state(ReportFlow.video)
    await message.answer(t.ASK_VIDEO)


@router.message(ReportFlow.video)
async def take_live_video(message: Message, state: FSMContext, db: JsonStorage) -> None:
    if message.forward_origin is not None:
        await message.answer("🚫 Uzatilgan (forward) video qabul qilinmaydi — hozir o'zingiz dumaloq jonli video yozing!")
        return
    # Only Telegram video_note (round live video) cannot be picked from gallery
    if not message.video_note:
        await message.answer(t.NEED_LIVE_VIDEO)
        return
    vn = message.video_note
    if is_duplicate_photo(db.reports, vn.file_unique_id):
        await message.answer(t.DUP_VIDEO)
        return
    await state.update_data(video=vn.file_id, video_type="video_note", video_uid=vn.file_unique_id)
    data = await state.get_data()
    if data.get("product") and data.get("expired_on"):  # prefilled by the Web App
        await _ask_confirm(message, state, db)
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
async def expiry(message: Message, state: FSMContext, db: JsonStorage) -> None:
    try:
        d = parse_expiry(message.text)
    except ValueError as e:
        await message.answer(f"⚠️ {e}")
        return
    await state.update_data(expired_on=d.isoformat())
    await message.answer(t.OVERDUE.format(today=f"{date.today():%d.%m.%Y}", days=overdue_days(d)))
    await _ask_confirm(message, state, db)


async def _ask_confirm(message: Message, state: FSMContext, db: JsonStorage) -> None:
    await state.set_state(ReportFlow.confirm)
    data = await state.get_data()
    await message.answer("Deyarli tayyor!", reply_markup=ReplyKeyboardRemove())
    await message.answer(summary(data, db.stores), reply_markup=confirm_kb())


@router.callback_query(ReportFlow.confirm, F.data == "confirm:send")
async def send(cb: CallbackQuery, state: FSMContext, db: JsonStorage, bot: Bot, settings: Settings) -> None:
    data = await state.get_data()
    if err := check_limits(db.reports, cb.from_user.id, data["store_id"]):
        await cb.answer(err, show_alert=True)
        return
    store_id = data["store_id"]
    if ns := data.get("new_store"):
        store = await db.add_store(ns["name"], ns["lat"], ns["lng"], ns.get("address", ""), ns.get("kind", "minimarket"), by=cb.from_user.id)
        store_id = store["id"]
    d = date.fromisoformat(data["expired_on"])
    rec = await db.add_report(
        {
            "user_id": cb.from_user.id,
            "user_name": cb.from_user.full_name,
            "store_id": store_id,
            "limit_key": data["store_id"],
            "product": data["product"],
            "category": data.get("category", ""),
            "expired_on": data["expired_on"],
            "overdue_days": overdue_days(d),
            "note": data.get("note", ""),
            "photos": data["photos"],
            "photo_uids": data["photo_uids"],
            "video": data.get("video"),
            "video_type": data.get("video_type"),
            "video_uid": data.get("video_uid"),
            "lat": data.get("lat"),
            "lng": data.get("lng"),
            "source": "webapp" if data.get("from_webapp") else "telegram",
        }
    )
    await state.clear()
    await cb.message.edit_reply_markup(reply_markup=None)
    await cb.message.answer(t.SENT.format(id=rec["id"]), reply_markup=main_menu(settings))
    await cb.answer("Yuborildi ✅")
    await notify_admins(bot, settings, rec, db.stores)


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


@router.message(StateFilter(ReportFlow.product, ReportFlow.expiry, ReportFlow.new_store))
async def need_text(message: Message) -> None:
    await message.answer("Matn ko'rinishida yozing.")
