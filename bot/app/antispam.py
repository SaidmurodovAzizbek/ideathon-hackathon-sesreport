"""Spamga qarshi himoya: tezlik cheklovi, kunlik limit, takroriy rasm."""
import time
from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import CallbackQuery, Message, TelegramObject

DAY = 86_400
PER_STORE_PER_DAY = 1
PER_USER_PER_DAY = 5


def check_limits(reports: list[dict], user_id: int, store_id: str, now: float | None = None) -> str | None:
    """Xato matnini qaytaradi yoki None (ruxsat)."""
    now = now or time.time()
    today = [r for r in reports if r["user_id"] == user_id and now - r["created_at"] < DAY and r["status"] != "rejected"]
    if sum(store_id in (r["store_id"], r.get("limit_key")) for r in today) >= PER_STORE_PER_DAY:
        return "Bu do'kon haqida bugun xabar bergansiz. Ertaga qayta urinib ko'ring."
    if len(today) >= PER_USER_PER_DAY:
        return f"Kunlik limit: {PER_USER_PER_DAY} ta xabar. Ertaga davom eting."
    return None


def is_duplicate_photo(reports: list[dict], file_unique_id: str) -> bool:
    """Bir xil rasm (Telegram file_unique_id yoki Web App rasmi sha256) boshqa shikoyatda ishlatilganmi."""
    return any(file_unique_id in r.get("photo_uids", []) or file_unique_id in r.get("photo_hashes", []) for r in reports)


class ThrottlingMiddleware(BaseMiddleware):
    """Foydalanuvchi `rate` soniyadan tez yozsa — xabar e'tiborsiz qoldiriladi."""

    def __init__(self, rate: float = 0.7, clock: Callable[[], float] = time.monotonic):
        self.rate = rate
        self.clock = clock
        self._last: dict[int, float] = {}
        self._warned: set[int] = set()

    async def __call__(
        self,
        handler: Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        user = getattr(event, "from_user", None)
        if user is None:
            return await handler(event, data)
        now = self.clock()
        last = self._last.get(user.id, 0.0)
        self._last[user.id] = now
        if now - last < self.rate:
            if user.id not in self._warned:
                self._warned.add(user.id)
                if isinstance(event, Message):
                    await event.answer("⏳ Sekinroq, iltimos.")
                elif isinstance(event, CallbackQuery):
                    await event.answer("⏳ Sekinroq", show_alert=False)
            return None
        self._warned.discard(user.id)
        return await handler(event, data)
