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


def card(r: dict, extra=()) -> str:
    store = find_store(r["store_id"], extra) or {"name": "?", "address": "", "trust": 0}
    head = {"pending": "🆕 Yangi xabar", "verified": "✅ TASDIQLANDI", "rejected": "❌ RAD ETILDI"}[r["status"]]
    lines = [
        f"<b>{head} #{r['id']}</b>",
        f"🏪 {escape(store['name'])}{' 🆕' if store.get('custom') else ''} [{grade(store['trust'])}·{store['trust']}] — {escape(store['address'])}",
    ]
    if store.get("custom"):
        lines.append(f'🗺 <a href="https://maps.google.com/?q={store["lat"]},{store["lng"]}">yangi do\'kon joylashuvi</a>')
    lines += [
        f"📦 {escape(r['product'])}",
        f"📅 Yaroqli edi: {r['expired_on']} (yuborilganda {r.get('overdue_days', '?')} kun o'tgan)",
        f"👤 {escape(r.get('user_name', ''))} · {r['source']}",
    ]
    if r.get("lat") is not None:
        lines.append(f'📍 <a href="https://maps.google.com/?q={r["lat"]},{r["lng"]}">yuboruvchi joylashuvi</a>')
    if r.get("note"):
        lines.append(f"💬 {escape(r['note'])}")
    if r.get("reason"):
        lines.append(f"Sabab: {escape(r['reason'])}")
    return "\n".join(lines)


async def send_card(bot: Bot, chat_id: int, r: dict, extra=()) -> None:
    media = [InputMediaPhoto(media=fid) for fid in r.get("photos", [])[:2]]
    if media:
        await bot.send_media_group(chat_id, media)
    if vid := r.get("video"):
        if r.get("video_type") == "video_note":
            await bot.send_video_note(chat_id, vid)
        else:
            await bot.send_video(chat_id, vid, caption="🎥 Jonli video dalil")
    await bot.send_message(chat_id, card(r, extra), reply_markup=moderation_kb(r["id"]), disable_web_page_preview=True)


async def notify_admins(bot: Bot, settings: Settings, r: dict, extra=()) -> None:
    if not settings.admin_ids:
        log.warning("ADMIN_IDS bo'sh — xabar #%s moderatorsiz qoldi", r["id"])
    for admin_id in settings.admin_ids:
        try:
            await send_card(bot, admin_id, r, extra)
        except TelegramAPIError as e:  # the admin may have blocked the bot
            log.warning("Admin %s ga yuborilmadi: %s", admin_id, e)


@router.message(Command("pending"))
async def pending(message: Message, db: JsonStorage, bot: Bot) -> None:
    items = db.pending()
    if not items:
        await message.answer("Navbat bo'sh 🎉")
        return
    await message.answer(f"Tekshiruvda: {len(items)} ta. Birinchi 10 tasi:")
    for r in items[:10]:
        await send_card(bot, message.chat.id, r, db.stores)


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
        await cb.message.edit_text(card(r, db.stores), disable_web_page_preview=True)
        return
    r = await db.set_status(report_id, status, reason)
    await cb.message.edit_text(card(r, db.stores) + f"\n\n👮 {escape(cb.from_user.full_name)}", disable_web_page_preview=True)
    store = find_store(r["store_id"], db.stores) or {"name": "?"}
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
