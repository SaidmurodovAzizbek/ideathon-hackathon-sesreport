from datetime import UTC, date, datetime
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, computed_field
from pydantic.alias_generators import to_camel

from .trust import grade

UtcDatetime = Annotated[
    datetime, PlainSerializer(lambda d: d.replace(tzinfo=UTC).isoformat().replace("+00:00", "Z"), return_type=str)
]
StoreKind = Literal["supermarket", "minimarket", "bakery", "pharmacy"]
ReportStatus = Literal["pending", "verified", "rejected"]
ProductUnit = Literal["dona", "kg", "litr"]
PaymentMethod = Literal["at_pickup", "online"]
ReservationStatus = Literal["pending", "ready", "completed", "cancelled", "expired"]


class Schema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class StoreOut(Schema):
    id: str
    name: str
    kind: str
    address: str
    district: str
    lat: float
    lng: float
    trust: int
    trend: int
    reports_total: int
    reports_verified: int
    open_hours: str
    custom: bool

    @computed_field
    @property
    def grade(self) -> str:
        return grade(self.trust)


class StoreNear(StoreOut):
    distance_km: float | None = None


class ReplyOut(Schema):
    text: str
    at: UtcDatetime


class ReportOut(Schema):
    id: int
    store_id: str
    product: str
    category: str
    expired_on: date
    reported_at: UtcDatetime
    overdue_days: int
    status: ReportStatus
    source: str
    note: str
    author: str
    photos: list[str]
    lat: float | None
    lng: float | None
    reply: ReplyOut | None
    reject_reason: str | None


T = TypeVar("T")


class Page(Schema, Generic[T]):
    items: list[T]
    total: int


class PromoIn(Schema):
    product: str = Field(min_length=2, max_length=120)
    old_price: int = Field(gt=0)
    new_price: int = Field(gt=0)
    best_before: date
    ends_at: datetime
    qty: int = Field(default=1, ge=1, le=10_000)
    tag: str = Field(default="Aksiya", max_length=40)
    market_plus: bool = False
    pay_per_post_paid: bool = False


class PromoOut(Schema):
    id: int
    store_id: str
    product: str
    old_price: int
    new_price: int
    best_before: date
    ends_at: UtcDatetime
    qty: int
    tag: str
    market_plus: bool = False
    billing_source: str = "standard"

    @computed_field
    @property
    def discount(self) -> int:
        return round(100 * (1 - self.new_price / self.old_price))


class SubscriptionOut(Schema):
    store_id: str
    plan: str
    price_paid: int
    starts_at: UtcDatetime
    ends_at: UtcDatetime
    status: str


class ProductIn(Schema):
    name: str = Field(min_length=2, max_length=150)
    category: str = Field(default="Oziq-ovqat", max_length=60)
    price: int = Field(gt=0)
    sale_price: int | None = Field(default=None, gt=0)
    sale_hours: int = Field(default=24, ge=1, le=720)
    stock_qty: int = Field(default=1, ge=0, le=100_000)
    unit: ProductUnit = "dona"
    market_plus: bool = False
    pay_per_post_paid: bool = False


class ProductPatch(Schema):
    stock_qty: int | None = Field(default=None, ge=0, le=100_000)
    market_plus: bool | None = None


class ProductOut(Schema):
    id: int
    store_id: str
    name: str
    category: str
    price: int
    sale_price: int | None
    sale_ends_at: UtcDatetime | None
    stock_qty: int
    reserved_qty: int
    available_qty: int
    unit: str
    market_plus: bool
    billing_source: str
    status: str
    created_at: UtcDatetime

    @computed_field
    @property
    def discount(self) -> int:
        if not self.sale_price or self.sale_price >= self.price:
            return 0
        return round(100 * (1 - self.sale_price / self.price))


class ReservationItemIn(Schema):
    product_id: int
    qty: int = Field(ge=1, le=1000)


class ReservationIn(Schema):
    store_id: str
    customer_name: str = Field(min_length=2, max_length=120)
    customer_phone: str = Field(min_length=7, max_length=40)
    pickup_slot: str = Field(default="17:00", max_length=16)
    pickup_at: datetime | None = None
    note: str = Field(default="", max_length=500)
    payment_method: PaymentMethod = "at_pickup"
    items: list[ReservationItemIn] = Field(min_length=1)


class ReservationItemOut(Schema):
    product_id: int
    name: str
    qty: int
    unit: str
    unit_price: int
    original_price: int


class ReservationOut(Schema):
    id: int
    code: str
    store_id: str
    customer_name: str
    customer_phone: str
    note: str
    pickup_slot: str
    pickup_at: UtcDatetime
    expires_at: UtcDatetime
    extended: bool
    total_amount: int
    saved_amount: int
    payment_method: str
    payment_status: str
    status: ReservationStatus
    created_at: UtcDatetime
    items: list[ReservationItemOut]


class CompleteReservationIn(Schema):
    code: str | None = None


class ReplyIn(Schema):
    text: str = Field(min_length=2, max_length=600)


class RejectIn(Schema):
    reason: str = Field(min_length=2, max_length=200)


class OwnerTokenOut(Schema):
    store_id: str
    token: str


class Stats(Schema):
    stores: int
    reports: int
    pending: int
    verified: int
    rejected: int
    active_promos: int
    by_grade: dict[str, int]
