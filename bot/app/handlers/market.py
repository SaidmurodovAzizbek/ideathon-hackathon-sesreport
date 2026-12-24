from html import escape

from aiogram import Bot, F, Router
from aiogram.exceptions import TelegramAPIError
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message
from aiogram.utils.keyboard import InlineKeyboardBuilder

from .. import texts as t
from ..config import Settings
from ..geo import all_stores, find_store, grade
from ..keyboards import cancel_kb, main_menu
from ..storage import FREE_PRODUCT_LIMIT, JsonStorage, PAY_PER_POST_PRICE, SUBSCRIPTION_PRICE

router = Router(name="market")

SLOTS = ["15:30", "16:30", "17:00", "17:30", "18:00", "19:30"]


class SellerAddState(StatesGroup):
    waiting_product_line = State()


def fmt_money(n: int) -> str:
    return f"{n:,}".replace(",", " ") + " so'm"


def res_status_label(st: str) -> str:
    return {
        "pending": "⏳ Yig'ilmoqda",
        "ready": "✅ TAYYOR — Navbatsiz oling!",
        "completed": "📦 Olib ketildi",
        "cancelled": "❌ Bekor qilindi",
        "expired": "⌛ Muddati o'tdi",
    }.get(st, st)


def render_ticket(res: dict, extra=()) -> str:
    store = find_store(res["store_id"], extra) or {"name": res["store_id"], "address": ""}
    pay_txt = "💳 Onlayn to'langan ✓" if res.get("paid") else "🏪 Do'konda to'lanadi"
    lines = [
        f"🎟 <b>Bron #{res['id']}</b> — {res_status_label(res['status'])}",
        f"🔑 Navbatsiz olish PIN-kodi: <code>{res['code']}</code>",
        f"🏪 <b>{escape(store['name'])}</b> ({escape(store.get('address', ''))})",
        f"📦 {escape(res['product_name'])} × {res['qty']} {res['unit']}",
        f"🕔 Olib ketish vaqti: <b>Soat {res['pickup_slot']}</b>",
        f"💰 Jami: <b>{fmt_money(res['total'])}</b>"
        + (f" (aksiya tejami: −{fmt_money(res['saved'])})" if res.get("saved") else ""),
        pay_txt,
    ]
    return "\n".join(lines)


# ---------- BUYER: Catalog & Click-and-Collect ----------


@router.message(Command("market"))
@router.message(F.text == t.BTN_MARKET)
async def show_market(message: Message, db: JsonStorage) -> None:
    await db.expire_overdue_reservations()
    b = InlineKeyboardBuilder()
    b.button(text="🔥 50% Aksiyalar va ⚡ MarketPlus", callback_data="mk:hot")
    stores = all_stores(db.stores)
    for st in stores:
        cnt = sum(1 for p in db.products if p["store_id"] == st["id"] and p.get("status", "active") == "active")
        if cnt > 0:
            pro = " ★PRO" if db.is_subscribed(st["id"]) else ""
            b.button(
                text=f"[{grade(st['trust'])}] {st['name']}{pro} ({cnt} tovar)",
                callback_data=f"mk:st:{st['id']}",
            )
    b.adjust(1)
    await message.answer(
        "🛍 <b>Click & Collect — Mahalliy do'konlar bozori</b>\n"
        "Yetkazib berishsiz: bor mahsulotni oldindan bron qiling va borib <b>navbatsiz</b> olib keting.\n\n"
        "Do'konni yoki 50% aksiyalarni tanlang:",
        reply_markup=b.as_markup(),
    )


@router.callback_query(F.data == "mk:back")
async def back_to_market(cb: CallbackQuery, db: JsonStorage) -> None:
    await cb.answer()
    await show_market(cb.message, db)


@router.callback_query(F.data == "mk:hot")
async def show_hot_products(cb: CallbackQuery, db: JsonStorage) -> None:
    items = [
        p
        for p in db.products
        if p.get("status", "active") == "active"
        and (p.get("market_plus") or (p.get("sale_price") and p["sale_price"] <= p["price"] * 0.5))
    ]
    await _send_product_list(cb, db, "🔥 <b>50% Aksiyalar va ⚡ MarketPlus vitrinasi:</b>", items)


@router.callback_query(F.data.startswith("mk:st:"))
async def show_store_products(cb: CallbackQuery, db: JsonStorage) -> None:
    sid = cb.data.split(":")[2]
    st = find_store(sid, db.stores) or {"name": sid, "address": ""}
    items = [p for p in db.products if p["store_id"] == sid and p.get("status", "active") == "active"]
    title = f"🏪 <b>{escape(st['name'])}</b> ({escape(st.get('address', ''))}) katalogi:"
    await _send_product_list(cb, db, title, items)


async def _send_product_list(cb: CallbackQuery, db: JsonStorage, title: str, items: list[dict]) -> None:
    await cb.answer()
    if not items:
        await cb.message.answer("Hozircha faol mahsulotlar topilmadi.")
        return
    b = InlineKeyboardBuilder()
    lines = [title, ""]
    for p in items[:10]:
        st = find_store(p["store_id"], db.stores) or {"name": p["store_id"]}
        avail = max(0, p["stock_qty"] - p["reserved_qty"])
        price_now = p["sale_price"] if p.get("sale_price") else p["price"]
        off = round(100 * (1 - p["sale_price"] / p["price"])) if p.get("sale_price") else 0
        badges = []
        if off > 0:
            badges.append(f"−{off}%")
        if p.get("market_plus"):
            badges.append("⚡MarketPlus")
        badge_str = f" [{' · '.join(badges)}]" if badges else ""
        lines.append(
            f"• <b>{escape(p['name'])}</b>{badge_str}\n"
            f"  💰 <b>{fmt_money(price_now)}</b>"
            + (f" <s>{fmt_money(p['price'])}</s>" if off > 0 else "")
            + f" · Mavjud: {avail} {p['unit']} · 🏪 {escape(st['name'])}"
        )
        if avail > 0:
            b.button(text=f"🛍 Bron: {p['name']} ({fmt_money(price_now)})", callback_data=f"mk:p:{p['id']}")
    b.button(text="↩️ Do'konlar ro'yxati", callback_data="mk:back")
    b.adjust(1)
    await cb.message.answer("\n".join(lines), reply_markup=b.as_markup())


@router.callback_query(F.data.startswith("mk:p:"))
async def pick_qty(cb: CallbackQuery, db: JsonStorage) -> None:
    pid = int(cb.data.split(":")[2])
    p = db.get_product(pid)
    if not p:
        await cb.answer("Mahsulot topilmadi", show_alert=True)
        return
    avail = max(0, p["stock_qty"] - p["reserved_qty"])
    b = InlineKeyboardBuilder()
    for q in (1, 2, 3, 5):
        if q <= avail:
            b.button(text=f"{q} {p['unit']}", callback_data=f"mk:q:{pid}:{q}")
    b.adjust(4)
    await cb.answer()
    await cb.message.answer(
        f"📦 <b>{escape(p['name'])}</b> (mavjud: {avail} {p['unit']})\nNechta bron qilasiz?",
        reply_markup=b.as_markup(),
    )


@router.callback_query(F.data.startswith("mk:q:"))
async def pick_slot(cb: CallbackQuery) -> None:
    _, _, pid, qty = cb.data.split(":")
    b = InlineKeyboardBuilder()
    for sl in SLOTS:
        b.button(text=f"🕔 {sl}", callback_data=f"mk:sl:{pid}:{qty}:{sl.replace(':', '')}")
    b.adjust(3)
    await cb.answer()
    await cb.message.answer(
        "🕔 <b>Soat nechada do'kondan olib ketasiz?</b>\n"
        "<i>(Bron belgilangan vaqtdan keyin +45 daqiqa saqlanadi)</i>",
        reply_markup=b.as_markup(),
    )


@router.callback_query(F.data.startswith("mk:sl:"))
async def pick_payment(cb: CallbackQuery) -> None:
    _, _, pid, qty, sl_raw = cb.data.split(":")
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="🏪 Do'konda olib ketishda to'lash", callback_data=f"mk:pay:{pid}:{qty}:{sl_raw}:pickup")],
            [InlineKeyboardButton(text="💳 Hozir onlayn to'lash (10 soniyada olish)", callback_data=f"mk:pay:{pid}:{qty}:{sl_raw}:online")],
        ]
    )
    await cb.answer()
    await cb.message.answer("💳 <b>To'lov usulini tanlang:</b>", reply_markup=kb)


@router.callback_query(F.data.startswith("mk:pay:"))
async def finalize_reservation(cb: CallbackQuery, db: JsonStorage) -> None:
    _, _, pid, qty, sl_raw, pay_mode = cb.data.split(":")
    slot = f"{sl_raw[:2]}:{sl_raw[2:]}"
    try:
        res = await db.create_reservation(
            user_id=cb.from_user.id,
            user_name=cb.from_user.full_name,
            product_id=int(pid),
            qty=int(qty),
            pickup_slot=slot,
            payment_method="online" if pay_mode == "online" else "at_pickup",
        )
    except ValueError as e:
        await cb.answer(str(e), show_alert=True)
        return

    await cb.answer("Bron tasdiqlandi! 🎉")
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="⏳ +30 daq kechikaman", callback_data=f"ord:ext:{res['id']}"),
                InlineKeyboardButton(text="❌ Bekor qilish", callback_data=f"ord:can:{res['id']}"),
            ]
        ]
    )
    await cb.message.answer(
        "✅ <b>Mahsulotingiz muvaffaqiyatli bron qilindi!</b>\n\n"
        + render_ticket(res, db.stores)
        + "\n\n<i>Do'kon paketni tayyorlab «TAYYOR» bosishi bilan sizga xabar keladi.</i>",
        reply_markup=kb,
    )


@router.message(Command("orders"))
@router.message(F.text == t.BTN_ORDERS)
async def my_orders(message: Message, db: JsonStorage) -> None:
    await db.expire_overdue_reservations()
    items = db.user_reservations(message.from_user.id)
    if not items:
        await message.answer("Sizda hozircha bronlar yo'q. <b>🛍 Bozor · Bron qilish</b> tugmasi orqali bron qiling!")
        return
    for res in items[:5]:
        kb = None
        if res["status"] in ("pending", "ready"):
            btns = []
            if not res.get("extended"):
                btns.append(InlineKeyboardButton(text="⏳ +30 daq", callback_data=f"ord:ext:{res['id']}"))
            btns.append(InlineKeyboardButton(text="❌ Bekor qilish", callback_data=f"ord:can:{res['id']}"))
            kb = InlineKeyboardMarkup(inline_keyboard=[btns])
        await message.answer(render_ticket(res, db.stores), reply_markup=kb)


@router.callback_query(F.data.startswith("ord:ext:"))
async def extend_ord(cb: CallbackQuery, db: JsonStorage) -> None:
    rid = int(cb.data.split(":")[2])
    res = await db.extend_reservation(rid)
    if not res:
        await cb.answer("Uzaytirib bo'lmadi (faqat 1 marta mumkin)", show_alert=True)
        return
    await cb.answer("+30 daqiqaga uzaytirildi!")
    await cb.message.edit_text(render_ticket(res, db.stores) + "\n\n<i>⏱ +30 daqiqaga uzaytirildi</i>")


@router.callback_query(F.data.startswith("ord:can:"))
async def cancel_ord(cb: CallbackQuery, db: JsonStorage) -> None:
    rid = int(cb.data.split(":")[2])
    res = await db.cancel_reservation(rid)
    if not res:
        await cb.answer("Bron allaqachon yakunlangan", show_alert=True)
        return
    await cb.answer("Bron bekor qilindi, qoldiq do'konga qaytarildi")
    await cb.message.edit_text(render_ticket(res, db.stores))


# ---------- SELLER CABINET IN TELEGRAM ----------


@router.message(Command("seller"))
@router.message(F.text == t.BTN_SELLER)
async def seller_home(message: Message, db: JsonStorage) -> None:
    b = InlineKeyboardBuilder()
    for st in all_stores(db.stores)[:6]:
        pro = "★PRO" if db.is_subscribed(st["id"]) else "Pay-per-post"
        b.button(text=f"🏪 {st['name']} ({pro})", callback_data=f"slr:st:{st['id']}")
    b.adjust(1)
    await message.answer(
        "🏪 <b>Sotuvchi (Do'kon egasi) kabineti</b>\n"
        "Boshqarmoqchi bo'lgan do'koningizni tanlang:",
        reply_markup=b.as_markup(),
    )


@router.callback_query(F.data.startswith("slr:st:"))
async def seller_dashboard(cb: CallbackQuery, db: JsonStorage) -> None:
    sid = cb.data.split(":")[2]
    await _render_seller_dash(cb, db, sid)


async def _render_seller_dash(cb: CallbackQuery, db: JsonStorage, sid: str) -> None:
    await db.expire_overdue_reservations()
    st = find_store(sid, db.stores) or {"name": sid}
    sub = db.is_subscribed(sid)
    prods = [p for p in db.products if p["store_id"] == sid and p.get("status", "active") == "active"]
    active_res = [r for r in db.store_reservations(sid) if r["status"] in ("pending", "ready")]

    plan_text = (
        "★ <b>PRO Oylik Obuna faol</b> (mahsulotlar va 50% aksiyalar cheksiz BEPUL)"
        if sub
        else f"⚡ <b>Obunasiz (Pay-per-post)</b> — Tovarlar: {len(prods)}/{FREE_PRODUCT_LIMIT} ta, 50% aksiya = {fmt_money(PAY_PER_POST_PRICE)}"
    )

    b = InlineKeyboardBuilder()
    b.button(text=f"📥 Bronlarni boshqarish ({len(active_res)} faol)", callback_data=f"slr:ords:{sid}")
    b.button(text="➕ Mahsulot / 50% Aksiya qo'shish", callback_data=f"slr:add:{sid}")
    if sub:
        b.button(text="⏱ Obuna tugashini sinash (Edge-case)", callback_data=f"slr:exp:{sid}")
    else:
        b.button(text=f"★ Oylik Obuna yoqish ({fmt_money(SUBSCRIPTION_PRICE)})", callback_data=f"slr:sub:{sid}")
    b.adjust(1)

    await cb.answer()
    await cb.message.answer(
        f"🏪 <b>{escape(st['name'])} — Do'kon boshqaruvi</b>\n"
        f"{plan_text}\n"
        f"📦 Faol mahsulotlar: <b>{len(prods)} ta</b> · 🎟 Kutayotgan bronlar: <b>{len(active_res)} ta</b>",
        reply_markup=b.as_markup(),
    )


@router.callback_query(F.data.startswith("slr:sub:"))
async def seller_activate_sub(cb: CallbackQuery, db: JsonStorage) -> None:
    sid = cb.data.split(":")[2]
    await db.subscribe_store(sid)
    await cb.answer("★ Oylik PRO Obuna faollashtirildi!", show_alert=True)
    await _render_seller_dash(cb, db, sid)


@router.callback_query(F.data.startswith("slr:exp:"))
async def seller_expire_sub(cb: CallbackQuery, db: JsonStorage) -> None:
    sid = cb.data.split(":")[2]
    await db.expire_subscription(sid)
    await cb.answer("Obuna muddati tugatildi — Pay-per-post rejimiga o'tdi", show_alert=True)
    await _render_seller_dash(cb, db, sid)


@router.callback_query(F.data.startswith("slr:ords:"))
async def seller_orders(cb: CallbackQuery, db: JsonStorage) -> None:
    sid = cb.data.split(":")[2]
    items = db.store_reservations(sid)
    await cb.answer()
    if not items:
        await cb.message.answer("Bu do'konda hozircha bronlar yo'q.")
        return
    for res in items[:6]:
        kb = None
        if res["status"] in ("pending", "ready"):
            row = []
            if res["status"] == "pending":
                row.append(InlineKeyboardButton(text="✅ TAYYOR qilish", callback_data=f"slr:rdy:{res['id']}"))
            row.append(InlineKeyboardButton(text=f"📦 Topshirildi (PIN {res['code']})", callback_data=f"slr:done:{res['id']}"))
            kb = InlineKeyboardMarkup(inline_keyboard=[row])
        await cb.message.answer(
            f"👤 Xaridor: <b>{escape(res['user_name'])}</b>\n" + render_ticket(res, db.stores),
            reply_markup=kb,
        )


@router.callback_query(F.data.startswith("slr:rdy:"))
async def seller_mark_ready(cb: CallbackQuery, db: JsonStorage, bot: Bot) -> None:
    rid = int(cb.data.split(":")[2])
    res = await db.set_reservation_ready(rid)
    if not res:
        await cb.answer("Allaqachon o'zgartirilgan", show_alert=True)
        return
    await cb.answer("Status «TAYYOR» qilindi!")
    kb = InlineKeyboardMarkup(
        inline_keyboard=[[InlineKeyboardButton(text=f"📦 Topshirildi (PIN {res['code']})", callback_data=f"slr:done:{res['id']}")]]
    )
    await cb.message.edit_text(
        f"👤 Xaridor: <b>{escape(res['user_name'])}</b>\n" + render_ticket(res, db.stores),
        reply_markup=kb,
    )
    try:
        st = find_store(res["store_id"], db.stores) or {"name": res["store_id"]}
        await bot.send_message(
            res["user_id"],
            f"🎉 <b>Buyurtmangiz {escape(st['name'])} do'konida TAYYOR!</b>\n"
            f"Navbatsiz kirib <code>{res['code']}</code> PIN-kodni ko'rsating va olib keting.",
        )
    except TelegramAPIError:
        pass


@router.callback_query(F.data.startswith("slr:done:"))
async def seller_complete(cb: CallbackQuery, db: JsonStorage) -> None:
    rid = int(cb.data.split(":")[2])
    res = await db.complete_reservation(rid)
    if not res:
        await cb.answer("Bron yakunlangan", show_alert=True)
        return
    await cb.answer("Xarid yakunlandi, ombor qoldig'idan ayirildi!")
    await cb.message.edit_text(f"👤 Xaridor: <b>{escape(res['user_name'])}</b>\n" + render_ticket(res, db.stores))


@router.callback_query(F.data.startswith("slr:add:"))
async def seller_add_prompt(cb: CallbackQuery, state: FSMContext) -> None:
    sid = cb.data.split(":")[2]
    await state.set_state(SellerAddState.waiting_product_line)
    await state.update_data(store_id=sid)
    await cb.answer()
    await cb.message.answer(
        "➕ <b>Yangi mahsulot / 50% aksiya qo'shish</b>\n\n"
        "Quyidagi formatda 1 qatorda yozib yuboring:\n"
        "<code>Nomi | Narxi | Aksiya narxi (yoki 0) | Qoldiq soni</code>\n\n"
        "Misol (50% aksiya + MarketPlus):\n"
        "<code>Qaymoq 400g | 24000 | 12000 | 15</code>",
        reply_markup=cancel_kb(),
    )


@router.message(SellerAddState.waiting_product_line)
async def seller_save_product(message: Message, state: FSMContext, db: JsonStorage, settings: Settings) -> None:
    parts = [x.strip() for x in (message.text or "").split("|")]
    if len(parts) < 4:
        await message.answer("Format xato. Misol: <code>Qaymoq 400g | 24000 | 12000 | 15</code>")
        return
    name = parts[0]
    try:
        price = int(parts[1])
        sale = int(parts[2]) or None
        qty = int(parts[3])
    except ValueError:
        await message.answer("Narx va qoldiq faqat son bo'lishi kerak.")
        return

    data = await state.get_data()
    sid = data["store_id"]

    try:
        rec = await db.add_product(sid, name, price, sale, qty, market_plus=bool(sale))
    except PermissionError:
        await state.update_data(pending_prod={"name": name, "price": price, "sale": sale, "qty": qty})
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text=f"💳 Bir martalik to'lash ({fmt_money(PAY_PER_POST_PRICE)})", callback_data="slr:ppp:pay")],
                [InlineKeyboardButton(text=f"★ PRO Obuna olish ({fmt_money(SUBSCRIPTION_PRICE)} — cheksiz)", callback_data="slr:ppp:sub")],
            ]
        )
        await message.answer(
            "⚡ <b>50% chegirmali aksiya — Tarif tekshiruvi</b>\n"
            "Do'koningizda faol oylik obuna yo'q. 50% aksiyani joylash uchun bir martalik to'lov qiling yoki PRO obunaga o'ting:",
            reply_markup=kb,
        )
        return
    except ValueError as e:
        await state.clear()
        await message.answer(f"⚠️ {e}", reply_markup=main_menu(settings))
        return

    await state.clear()
    await message.answer(
        f"✅ <b>{escape(rec['name'])}</b> katalogga qo'shildi! ({rec['billing_source']})",
        reply_markup=main_menu(settings),
    )


@router.callback_query(F.data.startswith("slr:ppp:"))
async def seller_pay_per_post(cb: CallbackQuery, state: FSMContext, db: JsonStorage, settings: Settings) -> None:
    mode = cb.data.split(":")[2]
    data = await state.get_data()
    sid = data.get("store_id")
    pend = data.get("pending_prod")
    if not sid or not pend:
        await cb.answer("Ma'lumot eskirgan", show_alert=True)
        return

    if mode == "sub":
        await db.subscribe_store(sid)
        rec = await db.add_product(sid, pend["name"], pend["price"], pend["sale"], pend["qty"], market_plus=True)
        note = "★ PRO Oylik Obuna yoqildi va 50% aksiya BEPUL joylandi!"
    else:
        rec = await db.add_product(
            sid, pend["name"], pend["price"], pend["sale"], pend["qty"], market_plus=True, pay_per_post_paid=True
        )
        note = f"💳 Bir martalik to'lov ({fmt_money(PAY_PER_POST_PRICE)}) qabul qilindi va 50% aksiya joylandi!"

    await state.clear()
    await cb.answer("Tayyor!")
    await cb.message.answer(f"{note}\n📦 <b>{escape(rec['name'])}</b> katalogda faol.", reply_markup=main_menu(settings))
