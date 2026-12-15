import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    bot_token: str
    webapp_url: str = ""
    admin_ids: frozenset[int] = field(default_factory=frozenset)
    data_dir: Path = Path("data")
    web_host: str = "127.0.0.1"
    web_port: int = 8081
    allow_no_photos: bool = False  # test rejimi: Web App rasmsiz shikoyat yubora oladi

    @property
    def webapp_enabled(self) -> bool:
        # Telegram Web App faqat HTTPS manzil bilan ishlaydi
        return self.webapp_url.startswith("https://")

    def is_admin(self, user_id: int) -> bool:
        return user_id in self.admin_ids


def load_settings() -> Settings:
    token = os.getenv("BOT_TOKEN", "").strip()
    if not token:
        raise SystemExit("BOT_TOKEN topilmadi. bot/.env faylini .env.example asosida yarating.")
    admins = frozenset(int(x) for x in os.getenv("ADMIN_IDS", "").replace(" ", "").split(",") if x.isdigit())
    return Settings(
        bot_token=token,
        webapp_url=os.getenv("WEBAPP_URL", "").rstrip("/"),
        admin_ids=admins,
        data_dir=Path(os.getenv("DATA_DIR", "data")),
        web_host=os.getenv("WEB_HOST", "127.0.0.1"),
        web_port=int(os.getenv("WEB_PORT", "8081")),
        allow_no_photos=os.getenv("ALLOW_NO_PHOTOS", "0") == "1",
    )
