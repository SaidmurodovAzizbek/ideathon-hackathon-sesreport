from datetime import datetime
from html import escape

from aiogram import F, Router
from aiogram.filters import Command, CommandStart, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.types import Message

from .. import texts as t
from ..config import Settings
from ..geo import find_store
from ..keyboards import main_menu, webapp_inline
from ..storage import JsonStorage

router = Router(name="common")


@router.message(CommandStart())
async def start(message: Message, state: FSMContext, settings: Settings) -> None:
    await state.clear()
    await message.answer(t.START.format(report=t.BTN_REPORT), reply_markup=main_menu(settings))
    if kb := webapp_inline(settings):
        await message.answer("Xarita, do'konlar reytingi va aksiyalar — Web App'da:", reply_markup=kb)


@router.message(Command("help"))
@router.message(F.text == t.BTN_HELP)
async def help_(message: Message) -> None:
    await message.answer(t.HELP)


@router.message(Command("cancel"), StateFilter("*"))
@router.message(F.text == t.BTN_CANCEL, StateFilter("*"))
async def cancel(message: Message, state: FSMContext, settings: Settings) -> None:
    await state.clear()
    await message.answer(t.CANCELLED, reply_markup=main_menu(settings))


@router.message(Command("my"))
@router.message(F.text == t.BTN_MY)
async def my_reports(message: Message, db: JsonStorage) -> None:
    items = db.by_user(message.from_user.id)
    if not items:
        await message.answer(t.NO_REPORTS)
        return
    lines = ["<b>Oxirgi xabarlaringiz:</b>"]
    for r in items:
        store = find_store(r["store_id"], db.stores) or {"name": "?"}
        when = datetime.fromtimestamp(r["created_at"]).strftime("%d.%m %H:%M")
        line = f"#{r['id']} · {escape(r['product'])} · {escape(store['name'])} — {t.STATUS[r['status']]} <i>({when})</i>"
        if r.get("reason"):
            line += f"\n    sabab: {escape(r['reason'])}"
        lines.append(line)
    await message.answer("\n".join(lines))
