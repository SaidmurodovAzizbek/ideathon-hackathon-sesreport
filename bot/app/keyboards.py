from aiogram.types import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    ReplyKeyboardMarkup,
    WebAppInfo,
)
from aiogram.utils.keyboard import InlineKeyboardBuilder

from . import texts as t
from .config import Settings
from .geo import fmt_km, grade


def main_menu(settings: Settings) -> ReplyKeyboardMarkup:
    rows = [
        [KeyboardButton(text=t.BTN_MARKET), KeyboardButton(text=t.BTN_ORDERS)],
        [KeyboardButton(text=t.BTN_SELLER), KeyboardButton(text=t.BTN_REPORT)],
    ]
    if settings.webapp_enabled:
        rows.append([KeyboardButton(text=t.BTN_WEBAPP, web_app=WebAppInfo(url=f"{settings.webapp_url}/tg"))])
    rows.append([KeyboardButton(text=t.BTN_MY), KeyboardButton(text=t.BTN_HELP)])
    return ReplyKeyboardMarkup(keyboard=rows, resize_keyboard=True)


def location_kb() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text=t.BTN_LOCATION, request_location=True)], [KeyboardButton(text=t.BTN_CANCEL)]],
        resize_keyboard=True,
        one_time_keyboard=True,
    )


def cancel_kb() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(keyboard=[[KeyboardButton(text=t.BTN_CANCEL)]], resize_keyboard=True)


def stores_kb(pairs: list[tuple[dict, float]]) -> InlineKeyboardMarkup:
    b = InlineKeyboardBuilder()
    for s, km in pairs:
        b.button(text=f"[{grade(s['trust'])}] {s['name']} · {fmt_km(km)}", callback_data=f"store:{s['id']}")
    b.button(text="➕ Do'kon ro'yxatda yo'q — shu joyda yangi", callback_data="store:new")
    b.adjust(1)
    return b.as_markup()


def confirm_kb() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="✅ Yuborish", callback_data="confirm:send")],
            [
                InlineKeyboardButton(text="🔁 Qaytadan", callback_data="confirm:restart"),
                InlineKeyboardButton(text="❌ Bekor", callback_data="confirm:cancel"),
            ],
        ]
    )


def moderation_kb(report_id: int) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="✅ Tasdiqlash", callback_data=f"mod:ok:{report_id}"),
                InlineKeyboardButton(text="❌ Rad etish", callback_data=f"mod:no:{report_id}"),
            ]
        ]
    )


def reasons_kb(report_id: int) -> InlineKeyboardMarkup:
    b = InlineKeyboardBuilder()
    for i, r in enumerate(t.REASONS):
        b.button(text=r, callback_data=f"mod:rej:{report_id}:{i}")
    b.button(text="↩️ Orqaga", callback_data=f"mod:back:{report_id}")
    b.adjust(2)
    return b.as_markup()


def webapp_inline(settings: Settings) -> InlineKeyboardMarkup | None:
    if not settings.webapp_enabled:
        return None
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="📱 Mini App (Xarita · Bron · Aksiya)", web_app=WebAppInfo(url=f"{settings.webapp_url}/tg"))],
            [
                InlineKeyboardButton(text="🛍 Web Bozor", web_app=WebAppInfo(url=f"{settings.webapp_url}/market")),
                InlineKeyboardButton(text="🏪 Web Kabinet", web_app=WebAppInfo(url=f"{settings.webapp_url}/cabinet")),
            ],
        ]
    )
