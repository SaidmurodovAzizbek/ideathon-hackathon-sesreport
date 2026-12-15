"""Moderatsiya: adminlarga yangi xabar keladi, ular tasdiqlaydi yoki rad etadi."""
import logging
from html import escape

from aiogram import Bot, F, Router
from aiogram.exceptions import TelegramAPIError
from aiogram.filters import BaseFilter, Command
from aiogram.types import CallbackQuery, InputMediaPhoto, Message, TelegramObject

from .. import texts as t
from ..config import Settings
from ..geo import find_store, grade
from ..keyboards import moderation_kb, reasons_kb
from ..storage import JsonStorage

router = Router(name="admin")
log = logging.getLogger(__name__)


class IsAdmin(BaseFilter):
    async def __call__(self, event: TelegramObject, settings: Settings) -> bool:
        user = getattr(event, "from_user", None)
        return bool(user) and settings.is_admin(user.id)


router.message.filter(IsAdmin())
router.callback_query.filter(IsAdmin())


def card(r: dict) -> str:
    store = find_store(r["store_id"]) or {"name": "?", "address": "", "trust": 0}
    head = {"pending": "🆕 Yangi xabar", "verified": "✅ TASDIQLANDI", "rejected": "❌ RAD ETILDI"}[r["status"]]
    text = (
        f"<b>{head} #{r['id']}</b>\n"
        f"🏪 {escape(store['name'])} [{grade(store['trust'])}·{store['trust']}] — {escape(store['address'])}\n"
        f"📦 {escape(r['product'])}\n"
        f"📅 Yaroqli edi: {r['expired_on']}\n"
        f"👤 {escape(r.get('user_name', ''))} · {r['source']}"
    )
    if r.get("note"):
        text += f"\n💬 {escape(r['note'])}"
    if r.get("reason"):
        text += f"\nSabab: {escape(r['reason'])}"
    return text


async def send_card(bot: Bot, chat_id: int, r: dict) -> None:
    media = [InputMediaPhoto(media=fid) for fid in r.get("photos", [])[:2]]
    if media:
        await bot.send_media_group(chat_id, media)
    await bot.send_message(chat_id, card(r), reply_markup=moderation_kb(r["id"]))


async def notify_admins(bot: Bot, settings: Settings, r: dict) -> None:
    if not settings.admin_ids:
        log.warning("ADMIN_IDS bo'sh — xabar #%s moderatorsiz qoldi", r["id"])
    for admin_id in settings.admin_ids:
        try:
            await send_card(bot, admin_id, r)
        except TelegramAPIError as e:  # admin botni bloklagan bo'lishi mumkin
            log.warning("Admin %s ga yuborilmadi: %s", admin_id, e)


@router.message(Command("pending"))
async def pending(message: Message, db: JsonStorage, bot: Bot) -> None:
    items = db.pending()
    if not items:
        await message.answer("Navbat bo'sh 🎉")
        return
    await message.answer(f"Tekshiruvda: {len(items)} ta. Birinchi 10 tasi:")
    for r in items[:10]:
        await send_card(bot, message.chat.id, r)


@router.message(Command("stats"))
async def stats(message: Message, db: JsonStorage) -> None:
    by = {s: sum(r["status"] == s for r in db.reports) for s in t.STATUS}
    await message.answer("📊 " + " · ".join(f"{t.STATUS[k]}: {v}" for k, v in by.items()))


async def _decide(cb: CallbackQuery, db: JsonStorage, bot: Bot, report_id: int, status: str, reason: str | None = None) -> None:
    r = db.get(report_id)
    if r is None:
        await cb.answer("Topilmadi", show_alert=True)
        return
    if r["status"] != "pending":
        await cb.answer(f"Allaqachon: {t.STATUS[r['status']]}", show_alert=True)
        await cb.message.edit_text(card(r))
        return
    r = await db.set_status(report_id, status, reason)
    await cb.message.edit_text(card(r) + f"\n\n👮 {escape(cb.from_user.full_name)}")
    store = find_store(r["store_id"]) or {"name": "?"}
    msg = (
        t.VERIFIED.format(id=r["id"], product=escape(r["product"]), store=escape(store["name"]))
        if status == "verified"
        else t.REJECTED.format(id=r["id"], reason=escape(reason or ""))
    )
    try:
        await bot.send_message(r["user_id"], msg)
    except TelegramAPIError as e:
        log.info("Foydalanuvchiga xabar yetmadi: %s", e)
    await cb.answer("Saqlandi")


@router.callback_query(F.data.startswith("mod:ok:"))
async def approve(cb: CallbackQuery, db: JsonStorage, bot: Bot) -> None:
    await _decide(cb, db, bot, int(cb.data.split(":")[2]), "verified")


@router.callback_query(F.data.startswith("mod:no:"))
async def ask_reason(cb: CallbackQuery) -> None:
    await cb.message.edit_reply_markup(reply_markup=reasons_kb(int(cb.data.split(":")[2])))
    await cb.answer()


@router.callback_query(F.data.startswith("mod:back:"))
async def back(cb: CallbackQuery) -> None:
    await cb.message.edit_reply_markup(reply_markup=moderation_kb(int(cb.data.split(":")[2])))
    await cb.answer()


@router.callback_query(F.data.startswith("mod:rej:"))
async def reject(cb: CallbackQuery, db: JsonStorage, bot: Bot) -> None:
    _, _, rid, idx = cb.data.split(":")
    await _decide(cb, db, bot, int(rid), "rejected", t.REASONS[int(idx)])
