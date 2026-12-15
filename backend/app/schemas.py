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

    @computed_field
    @property
    def discount(self) -> int:
        return round(100 * (1 - self.new_price / self.old_price))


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
