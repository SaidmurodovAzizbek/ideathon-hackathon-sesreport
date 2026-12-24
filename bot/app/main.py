import asyncio
import logging

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import BotCommand, MenuButtonDefault, MenuButtonWebApp, WebAppInfo

from .antispam import ThrottlingMiddleware
from .config import load_settings
from .handlers import admin, common, market, report, webapp
from .storage import JsonStorage
from .web import start_web


def build_dispatcher() -> Dispatcher:
    dp = Dispatcher(storage=MemoryStorage())
    throttle = ThrottlingMiddleware(rate=0.7)
    dp.message.middleware(throttle)
    dp.callback_query.middleware(throttle)
    # order matters: admin, Web App, and market routers before generic ones
    dp.include_routers(admin.router, webapp.router, market.router, common.router, report.router)
    return dp


async def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    settings = load_settings()
    db = JsonStorage(settings.data_dir / "reports.json")
    bot = Bot(settings.bot_token, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    await bot.set_my_commands(
        [
            BotCommand(command="start", description="Boshlash"),
            BotCommand(command="market", description="Bozor va oldindan bron (O'zi olib ketish)"),
            BotCommand(command="orders", description="Mening bronlarim va PIN-kod"),
            BotCommand(command="seller", description="Do'kon egasi kabineti (Obuna va MarketPlus)"),
            BotCommand(command="report", description="Muddati o'tgan mahsulot haqida xabar"),
            BotCommand(command="my", description="Mening shikoyatlarim"),
            BotCommand(command="help", description="Yordam"),
            BotCommand(command="cancel", description="Bekor qilish"),
        ]
    )
    if settings.webapp_enabled:
        await bot.set_chat_menu_button(
            menu_button=MenuButtonWebApp(text="🛍 Web Panel", web_app=WebAppInfo(url=f"{settings.webapp_url}/tg"))
        )
    else:
        await bot.set_chat_menu_button(menu_button=MenuButtonDefault())
    dp = build_dispatcher()
    logging.info("Bot ishga tushdi. Web App: %s, adminlar: %d", settings.webapp_url or "—", len(settings.admin_ids))
    runner = await start_web(bot, db, settings)
    try:
        await dp.start_polling(bot, db=db, settings=settings)
    finally:
        await runner.cleanup()


if __name__ == "__main__":
    asyncio.run(main())
