"""Ishga tushirish: `python -m app.main` (bot/ papkasidan)."""
import asyncio
import logging

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import BotCommand

from .antispam import ThrottlingMiddleware
from .config import load_settings
from .handlers import admin, common, report, webapp
from .storage import JsonStorage
from .web import start_web


def build_dispatcher() -> Dispatcher:
    dp = Dispatcher(storage=MemoryStorage())
    throttle = ThrottlingMiddleware(rate=0.7)
    dp.message.middleware(throttle)
    dp.callback_query.middleware(throttle)
    # tartib muhim: admin buyruqlari va Web App ma'lumoti umumiy handlerlardan oldin
    dp.include_routers(admin.router, webapp.router, common.router, report.router)
    return dp


async def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    settings = load_settings()
    db = JsonStorage(settings.data_dir / "reports.json")
    bot = Bot(settings.bot_token, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    await bot.set_my_commands(
        [
            BotCommand(command="start", description="Boshlash"),
            BotCommand(command="report", description="Xabar berish"),
            BotCommand(command="my", description="Mening xabarlarim"),
            BotCommand(command="help", description="Yordam"),
            BotCommand(command="cancel", description="Bekor qilish"),
        ]
    )
    dp = build_dispatcher()
    logging.info("Bot ishga tushdi. Web App: %s, adminlar: %d", settings.webapp_url or "—", len(settings.admin_ids))
    runner = await start_web(bot, db, settings)  # Web App rasmli shikoyatlar uchun
    try:
        await dp.start_polling(bot, db=db, settings=settings)
    finally:
        await runner.cleanup()


if __name__ == "__main__":
    asyncio.run(main())
