"""Bot ichidagi kichik HTTP server: Telegram Web App rasmli shikoyatni shu yerga yuboradi.

`sendData` 4096 baytdan oshmaydi — rasm sig'maydi. Shuning uchun Web App FormData bilan
POST qiladi, foydalanuvchi esa Telegram imzolagan `initData` orqali tekshiriladi.
Lokal: Vite `/api` → 127.0.0.1:8081 proksi; prod: nginx `/api` → bot:8081.
"""
import hashlib
import json
import logging
import time
from datetime import date, datetime
from html import escape

from aiogram import Bot
from aiogram.exceptions import TelegramAPIError, TelegramForbiddenError
from aiogram.types import BufferedInputFile, InputMediaPhoto
from aiogram.utils.web_app import WebAppInitData, safe_parse_webapp_init_data
from aiohttp import web

from . import texts as t
from .antispam import check_limits, is_duplicate_photo
from .config import Settings
from .geo import find_store
from .handlers.admin import notify_admins
from .handlers.webapp import parse_payload
from .keyboards import main_menu
from .storage import JsonStorage
from .validation import overdue_days

log = logging.getLogger(__name__)

MAX_PHOTO = 8 * 1024 * 1024
INIT_DATA_TTL = 24 * 3600
PHOTO_MAX_AGE = 15 * 60  # rasm "jonli" — oxirgi 15 daqiqada olingan bo'lsin

BOT, DB, SETTINGS = web.AppKey("bot", Bot), web.AppKey("db", JsonStorage), web.AppKey("settings", Settings)


def verify_init_data(token: str, init_data: str, now: float | None = None) -> WebAppInitData:
    """Telegram imzosini va eskirmaganini tekshiradi. Xato bo'lsa ValueError."""
    try:
        wa = safe_parse_webapp_init_data(token, init_data)
    except ValueError as e:
        raise ValueError("Telegram imzosi noto'g'ri — Web App'ni bot ichidan oching") from e
    if (now or time.time()) - wa.auth_date.timestamp() > INIT_DATA_TTL:
        raise ValueError("Sessiya eskirgan — Web App'ni qayta oching")
    if wa.user is None:
        raise ValueError("Foydalanuvchi aniqlanmadi")
    return wa


def check_photo_times(taken: list, now: float | None = None) -> None:
    now = now or time.time()
    for iso in taken:
        try:
            ts = datetime.fromisoformat(str(iso).replace("Z", "+00:00")).timestamp()
        except ValueError as e:
            raise ValueError("Rasm vaqti noto'g'ri") from e
        if now - ts > PHOTO_MAX_AGE or ts - now > 120:
            raise ValueError("Rasmlar eskirgan — iltimos, hozir qaytadan suratga oling")


def err(msg: str, status: int = 400) -> web.Response:
    return web.json_response({"ok": False, "error": msg}, status=status)


async def report(request: web.Request) -> web.Response:
    bot, db, settings = request.app[BOT], request.app[DB], request.app[SETTINGS]
    form = await request.post()
    try:
        wa = verify_init_data(settings.bot_token, str(form.get("initData", "")))
    except ValueError as e:
        return err(str(e), 401)
    user = wa.user

    try:
        raw = json.loads(str(form.get("payload", "{}")))
        data = parse_payload(raw, db.stores)
        check_photo_times(raw.get("photosTakenAt", []))
    except ValueError as e:
        return err(str(e))

    photos: list[bytes] = []
    no_photos = not any(isinstance(form.get(k), web.FileField) for k in ("photo0", "photo1"))
    if no_photos and not settings.allow_no_photos:
        return err("Ikkala rasm ham kerak")
    for k in () if no_photos else ("photo0", "photo1"):
        f = form.get(k)
        if not isinstance(f, web.FileField) or not (f.content_type or "").startswith("image/"):
            return err("Ikkala rasm ham kerak")
        b = f.file.read(MAX_PHOTO + 1)
        if len(b) > MAX_PHOTO:
            return err("Rasm hajmi juda katta")
        photos.append(b)
    hashes = [hashlib.sha256(b).hexdigest() for b in photos]
    if photos and (hashes[0] == hashes[1] or any(is_duplicate_photo(db.reports, h) for h in hashes)):
        return err(t.DUP_PHOTO)

    limit_key = f"new:{data['new_store']['name'].lower()}" if "new_store" in data else data["store_id"]
    if e := check_limits(db.reports, user.id, limit_key):
        return err(e, 429)

    # rasmlarni foydalanuvchining o'ziga yuboramiz — Telegram file_id olinadi (adminlarga qayta yuklamasdan)
    store_name = data["new_store"]["name"] if "new_store" in data else find_store(data["store_id"], db.stores)["name"]
    caption = f"🧾 Web App orqali: <b>{escape(data['product'])}</b> — {escape(store_name)}"
    msgs = []
    try:
        if photos:
            msgs = await bot.send_media_group(
                user.id,
                [InputMediaPhoto(media=BufferedInputFile(b, f"p{i}.jpg"), caption=caption if i == 0 else None) for i, b in enumerate(photos)],
            )
        else:
            await bot.send_message(user.id, caption + "\n⚠️ Test rejimi: rasmsiz yuborildi")
    except TelegramForbiddenError:
        return err("Avval botga /start yozing, keyin qayta yuboring", 403)
    except TelegramAPIError as e:
        log.warning("Rasm yuborilmadi: %s", e)
        return err("Telegram rasmni qabul qilmadi, qayta urinib ko'ring", 502)

    store_id = data.get("store_id")
    if ns := data.get("new_store"):
        store_id = (await db.add_store(ns["name"], ns["lat"], ns["lng"], ns["address"], ns["kind"], by=user.id))["id"]
    rec = await db.add_report(
        {
            "user_id": user.id,
            "user_name": " ".join(x for x in (user.first_name, user.last_name) if x),
            "store_id": store_id,
            "limit_key": limit_key,
            "product": data["product"],
            "category": data["category"],
            "expired_on": data["expired_on"],
            "overdue_days": overdue_days(date.fromisoformat(data["expired_on"])),
            "note": data["note"],
            "photos": [m.photo[-1].file_id for m in msgs],
            "photo_uids": [m.photo[-1].file_unique_id for m in msgs],
            "photo_hashes": hashes,
            "lat": data["lat"],
            "lng": data["lng"],
            "source": "webapp" if photos else "webapp (rasmsiz test)",
        }
    )
    await bot.send_message(user.id, t.SENT.format(id=rec["id"]), reply_markup=main_menu(settings))
    await notify_admins(bot, settings, rec, db.stores)
    return web.json_response({"ok": True, "id": rec["id"]})


async def stores(request: web.Request) -> web.Response:
    """Foydalanuvchilar qo'shgan do'konlar (Web App xaritasi uchun)."""
    db = request.app[DB]
    keys = ("id", "name", "kind", "address", "district", "lat", "lng", "trust", "custom")
    out = [
        {**{k: s.get(k) for k in keys}, "trend": 0, "reportsTotal": 0, "reportsVerified": 0, "openHours": "—"}
        for s in db.stores
    ]
    return web.json_response(out)


async def health(_: web.Request) -> web.Response:
    return web.json_response({"ok": True})


def build_app(bot: Bot, db: JsonStorage, settings: Settings) -> web.Application:
    app = web.Application(client_max_size=2 * MAX_PHOTO + 64 * 1024)
    app[BOT], app[DB], app[SETTINGS] = bot, db, settings
    app.router.add_post("/api/webapp/report", report)
    app.router.add_get("/api/stores", stores)
    app.router.add_get("/api/health", health)
    return app


async def start_web(bot: Bot, db: JsonStorage, settings: Settings) -> web.AppRunner:
    runner = web.AppRunner(build_app(bot, db, settings))
    await runner.setup()
    await web.TCPSite(runner, settings.web_host, settings.web_port).start()
    log.info("Web App API: http://%s:%s/api", settings.web_host, settings.web_port)
    return runner
