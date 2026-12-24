import asyncio
import json
import os
import random
import time
from pathlib import Path
from typing import Any

FREE_PRODUCT_LIMIT = 5
SUBSCRIPTION_PRICE = 149_000
PAY_PER_POST_PRICE = 19_000
GRACE_SECONDS = 45 * 60

SEED_SUBSCRIPTIONS = {
    "s1": {"plan": "monthly_pro", "status": "active", "ends_offset": 18 * 86400},
    "s4": {"plan": "monthly_pro", "status": "active", "ends_offset": 25 * 86400},
    "s12": {"plan": "monthly_pro", "status": "active", "ends_offset": 10 * 86400},
}

SEED_PRODUCTS = [
    {"id": 1, "store_id": "s1", "name": "Yogurt naturalniy 4×120g", "category": "Sut", "price": 28000, "sale_price": 14000, "stock_qty": 24, "reserved_qty": 0, "unit": "dona", "market_plus": True, "billing_source": "subscription", "status": "active"},
    {"id": 2, "store_id": "s1", "name": "Pishloq Gollandskiy 300g", "category": "Sut", "price": 42000, "sale_price": None, "stock_qty": 15, "reserved_qty": 0, "unit": "dona", "market_plus": False, "billing_source": "subscription", "status": "active"},
    {"id": 3, "store_id": "s4", "name": "Issiq tandir non (kechki aksiya)", "category": "Non", "price": 6000, "sale_price": 3000, "stock_qty": 40, "reserved_qty": 0, "unit": "dona", "market_plus": True, "billing_source": "subscription", "status": "active"},
    {"id": 4, "store_id": "s4", "name": "Qatlama patir (sariyog'li)", "category": "Non", "price": 12000, "sale_price": None, "stock_qty": 18, "reserved_qty": 0, "unit": "dona", "market_plus": False, "billing_source": "subscription", "status": "active"},
    {"id": 5, "store_id": "s5", "name": "Sut Musaffo 3.2% 1L", "category": "Sut", "price": 15000, "sale_price": None, "stock_qty": 16, "reserved_qty": 0, "unit": "dona", "market_plus": False, "billing_source": "standard", "status": "active"},
    {"id": 6, "store_id": "s5", "name": "Shokoladli pechenye 400g", "category": "Shirinlik", "price": 26000, "sale_price": 13000, "stock_qty": 10, "reserved_qty": 0, "unit": "dona", "market_plus": True, "billing_source": "pay_per_post", "status": "active"},
    {"id": 7, "store_id": "s3", "name": "Tort Medoviy 1kg", "category": "Shirinlik", "price": 95000, "sale_price": 47500, "stock_qty": 6, "reserved_qty": 0, "unit": "dona", "market_plus": True, "billing_source": "pay_per_post", "status": "active"},
    {"id": 8, "store_id": "s6", "name": "Tovuq filesi 1kg", "category": "Go'sht", "price": 54000, "sale_price": 27000, "stock_qty": 12, "reserved_qty": 0, "unit": "kg", "market_plus": True, "billing_source": "pay_per_post", "status": "active"},
    {"id": 9, "store_id": "s12", "name": "Banan Ekvador 1kg", "category": "Meva", "price": 24000, "sale_price": 12000, "stock_qty": 35, "reserved_qty": 0, "unit": "kg", "market_plus": True, "billing_source": "subscription", "status": "active"},
]


class JsonStorage:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = asyncio.Lock()
        self._data: dict[str, Any] = self._read()
        self._ensure_market_seed()

    def _read(self) -> dict[str, Any]:
        if self.path.exists():
            return json.loads(self.path.read_text(encoding="utf-8"))
        return {"seq": 1000, "reports": [], "stores": []}

    def _ensure_market_seed(self) -> None:
        now = time.time()
        if "products" not in self._data:
            self._data["products"] = [dict(p) for p in SEED_PRODUCTS]
            self._data["prod_seq"] = len(SEED_PRODUCTS) + 1
        if "subscriptions" not in self._data:
            self._data["subscriptions"] = {
                sid: {"plan": v["plan"], "status": v["status"], "ends_at": now + v["ends_offset"]}
                for sid, v in SEED_SUBSCRIPTIONS.items()
            }
        if "reservations" not in self._data:
            self._data["reservations"] = []
            self._data["res_seq"] = 500

    def _flush(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._data, ensure_ascii=False, indent=1), encoding="utf-8")
        os.replace(tmp, self.path)

    @property
    def reports(self) -> list[dict]:
        return self._data["reports"]

    @property
    def stores(self) -> list[dict]:
        return self._data.setdefault("stores", [])

    @property
    def products(self) -> list[dict]:
        return self._data.setdefault("products", [])

    @property
    def reservations(self) -> list[dict]:
        return self._data.setdefault("reservations", [])

    @property
    def subscriptions(self) -> dict[str, dict]:
        return self._data.setdefault("subscriptions", {})

    def is_subscribed(self, store_id: str) -> bool:
        sub = self.subscriptions.get(store_id)
        return bool(sub and sub.get("status") == "active" and sub.get("ends_at", 0) > time.time())

    async def subscribe_store(self, store_id: str) -> dict:
        async with self._lock:
            sub = {"plan": "monthly_pro", "status": "active", "ends_at": time.time() + 30 * 86400}
            self.subscriptions[store_id] = sub
            for p in self.products:
                if p["store_id"] == store_id and p.get("status") == "paused_limit":
                    p["status"] = "active"
            self._flush()
            return sub

    async def expire_subscription(self, store_id: str) -> None:
        async with self._lock:
            if store_id in self.subscriptions:
                self.subscriptions[store_id]["status"] = "expired"
            kept = 0
            for p in self.products:
                if p["store_id"] != store_id:
                    continue
                if p.get("billing_source") == "subscription" and p.get("sale_price") and round(100 * (1 - p["sale_price"] / p["price"])) >= 50:
                    p["sale_price"] = None
                    p["billing_source"] = "standard"
                    p["market_plus"] = False
                if p.get("status", "active") == "active":
                    kept += 1
                    if kept > FREE_PRODUCT_LIMIT:
                        p["status"] = "paused_limit"
            self._flush()

    async def add_product(
        self,
        store_id: str,
        name: str,
        price: int,
        sale_price: int | None,
        stock_qty: int,
        market_plus: bool = False,
        pay_per_post_paid: bool = False,
    ) -> dict:
        async with self._lock:
            sub = self.is_subscribed(store_id)
            active_cnt = sum(1 for p in self.products if p["store_id"] == store_id and p.get("status", "active") == "active")
            if not sub and active_cnt >= FREE_PRODUCT_LIMIT:
                raise ValueError(f"Obunasiz rejimda {FREE_PRODUCT_LIMIT} ta bepul mahsulot limiti to'ldi.")
            off = round(100 * (1 - sale_price / price)) if sale_price and 0 < sale_price < price else 0
            if off >= 50:
                if sub:
                    billing = "subscription"
                elif pay_per_post_paid:
                    billing = "pay_per_post"
                else:
                    raise PermissionError("PAY_PER_POST_REQUIRED")
            else:
                billing = "subscription" if sub else "standard"

            pid = self._data.get("prod_seq", len(self.products) + 1)
            self._data["prod_seq"] = pid + 1
            rec = {
                "id": pid,
                "store_id": store_id,
                "name": name.strip(),
                "category": "Oziq-ovqat",
                "price": price,
                "sale_price": sale_price if sale_price and sale_price < price else None,
                "stock_qty": stock_qty,
                "reserved_qty": 0,
                "unit": "dona",
                "market_plus": market_plus,
                "billing_source": billing,
                "status": "active",
            }
            self.products.insert(0, rec)
            self._flush()
            return rec

    def get_product(self, product_id: int) -> dict | None:
        return next((p for p in self.products if p["id"] == product_id), None)

    async def expire_overdue_reservations(self) -> int:
        async with self._lock:
            now = time.time()
            changed = 0
            for res in self.reservations:
                if res["status"] in ("pending", "ready") and res.get("expires_at", 0) <= now:
                    prd = self.get_product(res["product_id"])
                    if prd:
                        prd["reserved_qty"] = max(0, prd["reserved_qty"] - res["qty"])
                    res["status"] = "expired"
                    changed += 1
            if changed:
                self._flush()
            return changed

    async def create_reservation(
        self,
        user_id: int,
        user_name: str,
        product_id: int,
        qty: int,
        pickup_slot: str,
        payment_method: str,
    ) -> dict:
        await self.expire_overdue_reservations()
        async with self._lock:
            prd = self.get_product(product_id)
            if not prd or prd.get("status", "active") != "active":
                raise ValueError("Mahsulot topilmadi")
            avail = max(0, prd["stock_qty"] - prd["reserved_qty"])
            if qty <= 0 or avail < qty:
                raise ValueError(f"Yetarli qoldiq yo'q (mavjud: {avail} {prd['unit']})")

            unit_price = prd["sale_price"] if prd.get("sale_price") else prd["price"]
            prd["reserved_qty"] += qty
            rid = self._data.get("res_seq", 500) + 1
            self._data["res_seq"] = rid
            now = time.time()
            rec = {
                "id": rid,
                "code": f"{random.randint(1000, 9999)}",
                "user_id": user_id,
                "user_name": user_name,
                "store_id": prd["store_id"],
                "product_id": prd["id"],
                "product_name": prd["name"],
                "qty": qty,
                "unit": prd["unit"],
                "unit_price": unit_price,
                "total": unit_price * qty,
                "saved": max(0, prd["price"] - unit_price) * qty,
                "pickup_slot": pickup_slot,
                "payment_method": payment_method,
                "paid": payment_method == "online",
                "status": "pending",
                "extended": False,
                "created_at": now,
                "expires_at": now + 2 * 3600 + GRACE_SECONDS,
            }
            self.reservations.insert(0, rec)
            self._flush()
            return rec

    def get_reservation(self, res_id: int) -> dict | None:
        return next((r for r in self.reservations if r["id"] == res_id), None)

    def user_reservations(self, user_id: int) -> list[dict]:
        return [r for r in self.reservations if r["user_id"] == user_id][:10]

    def store_reservations(self, store_id: str) -> list[dict]:
        return [r for r in self.reservations if r["store_id"] == store_id][:15]

    async def set_reservation_ready(self, res_id: int) -> dict | None:
        async with self._lock:
            res = self.get_reservation(res_id)
            if not res or res["status"] != "pending":
                return None
            res["status"] = "ready"
            self._flush()
            return res

    async def complete_reservation(self, res_id: int) -> dict | None:
        async with self._lock:
            res = self.get_reservation(res_id)
            if not res or res["status"] not in ("pending", "ready"):
                return None
            prd = self.get_product(res["product_id"])
            if prd:
                prd["stock_qty"] = max(0, prd["stock_qty"] - res["qty"])
                prd["reserved_qty"] = max(0, prd["reserved_qty"] - res["qty"])
            res["status"] = "completed"
            res["paid"] = True
            self._flush()
            return res

    async def cancel_reservation(self, res_id: int) -> dict | None:
        async with self._lock:
            res = self.get_reservation(res_id)
            if not res or res["status"] not in ("pending", "ready"):
                return None
            prd = self.get_product(res["product_id"])
            if prd:
                prd["reserved_qty"] = max(0, prd["reserved_qty"] - res["qty"])
            res["status"] = "cancelled"
            self._flush()
            return res

    async def extend_reservation(self, res_id: int) -> dict | None:
        async with self._lock:
            res = self.get_reservation(res_id)
            if not res or res["status"] not in ("pending", "ready") or res.get("extended"):
                return None
            res["expires_at"] += 1800
            res["extended"] = True
            self._flush()
            return res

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
