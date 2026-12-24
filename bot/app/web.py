"""HTTP endpoint for Web App reports with photos (sendData is capped at 4096 bytes)."""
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
MAX_VIDEO = 15 * 1024 * 1024
INIT_DATA_TTL = 24 * 3600
PHOTO_MAX_AGE = 15 * 60  # photos and video must be captured within the last 15 minutes

BOT, DB, SETTINGS = web.AppKey("bot", Bot), web.AppKey("db", JsonStorage), web.AppKey("settings", Settings)


def verify_init_data(token: str, init_data: str, now: float | None = None) -> WebAppInitData:
    """Check the Telegram signature and freshness; raise ValueError otherwise."""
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
        if raw.get("videoTakenAt"):
            check_photo_times([raw["videoTakenAt"]])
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

    video_bytes: bytes | None = None
    video_name = "video.webm"
    video_hash: str | None = None
    vf = form.get("video0")
    if isinstance(vf, web.FileField):
        if not (vf.content_type or "").startswith("video/"):
            return err("Faqat jonli video qabul qilinadi")
        vb = vf.file.read(MAX_VIDEO + 1)
        if len(vb) > MAX_VIDEO:
            return err("Video hajmi juda katta (max 15 MB)")
        video_hash = hashlib.sha256(vb).hexdigest()
        if is_duplicate_photo(db.reports, video_hash):
            return err(t.DUP_VIDEO)
        video_bytes = vb
        video_name = "video.mp4" if "mp4" in (vf.content_type or "") else "video.webm"
    elif not no_photos and not settings.allow_no_photos:
        return err("Jonli video dalil ham kerak (galereyadan yuklab bo'lmaydi)")

    limit_key = f"new:{data['new_store']['name'].lower()}" if "new_store" in data else data["store_id"]
    if e := check_limits(db.reports, user.id, limit_key):
        return err(e, 429)

    # echo photos to the user to get Telegram file_ids for admins
    store_name = data["new_store"]["name"] if "new_store" in data else find_store(data["store_id"], db.stores)["name"]
    caption = f"🧾 Web App orqali: <b>{escape(data['product'])}</b> — {escape(store_name)}"
    msgs = []
    vid_msg = None
    try:
        if photos:
            msgs = await bot.send_media_group(
                user.id,
                [InputMediaPhoto(media=BufferedInputFile(b, f"p{i}.jpg"), caption=caption if i == 0 else None) for i, b in enumerate(photos)],
            )
            if video_bytes:
                vid_msg = await bot.send_video(
                    user.id,
                    BufferedInputFile(video_bytes, video_name),
                    caption="🎥 Jonli video dalil",
                )
        else:
            await bot.send_message(user.id, caption + "\n⚠️ Test rejimi: rasm va videosiz yuborildi")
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
            "video": vid_msg.video.file_id if vid_msg and vid_msg.video else None,
            "video_type": "video" if vid_msg else None,
            "video_uid": vid_msg.video.file_unique_id if vid_msg and vid_msg.video else None,
            "video_hash": video_hash,
            "lat": data["lat"],
            "lng": data["lng"],
            "source": "webapp" if photos else "webapp (rasmsiz test)",
        }
    )
    await bot.send_message(user.id, t.SENT.format(id=rec["id"]), reply_markup=main_menu(settings))
    await notify_admins(bot, settings, rec, db.stores)
    return web.json_response({"ok": True, "id": rec["id"]})


async def stores(request: web.Request) -> web.Response:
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
    app = web.Application(client_max_size=2 * MAX_PHOTO + MAX_VIDEO + 128 * 1024)
    app[BOT], app[DB], app[SETTINGS] = bot, db, settings
    app.router.add_post("/api/webapp/report", report)
    app.router.add_get("/api/stores", stores)
    app.router.add_get("/api/health", health)

    # Single-service mode (e.g. Render): serve compiled frontend/dist from aiohttp
    static_dir = settings.static_dir
    if static_dir and (static_dir / "index.html").is_file():
        root = static_dir.resolve()
        index_file = root / "index.html"

        async def spa_handler(request: web.Request) -> web.StreamResponse:
            rel = request.match_info.get("path", "").lstrip("/")
            if rel.startswith("api/"):
                return err("Topilmadi", 404)
            if rel:
                candidate = (root / rel).resolve()
                try:
                    candidate.relative_to(root)
                except ValueError:
                    return err("Ruxsat yo'q", 403)
                if candidate.is_file():
                    resp = web.FileResponse(candidate)
                    if rel.startswith("assets/"):
                        resp.headers["Cache-Control"] = "public, max-age=31536000, immutable"
                    return resp
            resp = web.FileResponse(index_file)
            resp.headers["Cache-Control"] = "no-cache"
            return resp

        app.router.add_get("/", spa_handler)
        app.router.add_get("/{path:.*}", spa_handler)
    return app


async def start_web(bot: Bot, db: JsonStorage, settings: Settings) -> web.AppRunner:
    runner = web.AppRunner(build_app(bot, db, settings))
    await runner.setup()
    await web.TCPSite(runner, settings.web_host, settings.web_port).start()
    log.info("Web App API: http://%s:%s/api", settings.web_host, settings.web_port)
    return runner
