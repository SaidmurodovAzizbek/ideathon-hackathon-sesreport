"""Demo saqlash: JSON fayl. Keyin FastAPI + PostgreSQL ga almashtiriladi (interfeys o'zgarmaydi)."""
import asyncio
import json
import os
import time
from pathlib import Path
from typing import Any


class JsonStorage:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = asyncio.Lock()
        self._data: dict[str, Any] = self._read()

    def _read(self) -> dict[str, Any]:
        if self.path.exists():
            return json.loads(self.path.read_text(encoding="utf-8"))
        return {"seq": 1000, "reports": [], "stores": []}

    def _flush(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._data, ensure_ascii=False, indent=1), encoding="utf-8")
        os.replace(tmp, self.path)  # atomik yozish

    @property
    def reports(self) -> list[dict]:
        return self._data["reports"]

    @property
    def stores(self) -> list[dict]:
        """Foydalanuvchilar jonli lokatsiya bilan qo'shgan do'konlar."""
        return self._data.setdefault("stores", [])

    async def add_store(self, name: str, lat: float, lng: float, address: str = "", kind: str = "minimarket", by: int | None = None) -> dict:
        async with self._lock:
            n = len(self.stores) + 1
            rec = {
                "id": f"u{n}",
                "name": name,
                "kind": kind,
                "address": address or "Manzil ko'rsatilmagan",
                "district": "Yangi qo'shilgan",
                "lat": round(lat, 6),
                "lng": round(lng, 6),
                "trust": 80,
                "custom": True,
                "added_by": by,
                "created_at": time.time(),
            }
            self.stores.append(rec)
            self._flush()
            return rec

    async def add_report(self, report: dict) -> dict:
        async with self._lock:
            self._data["seq"] += 1
            rec = {**report, "id": self._data["seq"], "status": "pending", "created_at": time.time()}
            self._data["reports"].append(rec)
            self._flush()
            return rec

    def get(self, report_id: int) -> dict | None:
        return next((r for r in self.reports if r["id"] == report_id), None)

    async def set_status(self, report_id: int, status: str, reason: str | None = None) -> dict | None:
        async with self._lock:
            r = self.get(report_id)
            if r is None:
                return None
            r["status"] = status
            r["reason"] = reason
            r["moderated_at"] = time.time()
            self._flush()
            return r

    def by_user(self, user_id: int, limit: int = 10) -> list[dict]:
        return sorted((r for r in self.reports if r["user_id"] == user_id), key=lambda r: -r["created_at"])[:limit]

    def pending(self) -> list[dict]:
        return [r for r in self.reports if r["status"] == "pending"]
