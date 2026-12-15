import re
from datetime import date, timedelta
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, Query, Request, UploadFile
from sqlalchemy import func, select

from ..antispam import check_limits, image_ext, known_photos
from ..db import utcnow
from ..models import PhotoHash, Report, Store
from ..schemas import Page, ReportOut, ReportStatus, StoreKind
from ..security import DbDep, SettingsDep, sha256, verify_init_data

router = APIRouter(prefix="/api/reports", tags=["reports"])


def clean(s: str, limit: int) -> str:
    return re.sub(r"\s+", " ", s).strip()[:limit]


@router.get("", response_model=Page[ReportOut])
def list_reports(
    db: DbDep,
    status: ReportStatus | None = None,
    store_id: Annotated[str | None, Query(alias="storeId")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    stmt = select(Report)
    if status:
        stmt = stmt.where(Report.status == status)
    if store_id:
        stmt = stmt.where(Report.store_id == store_id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    items = db.scalars(stmt.order_by(Report.reported_at.desc()).limit(limit).offset(offset)).all()
    return {"items": items, "total": total}


@router.get("/{report_id}", response_model=ReportOut)
def report_detail(report_id: int, db: DbDep):
    if (r := db.get(Report, report_id)) is None:
        raise HTTPException(404, "Shikoyat topilmadi")
    return r


@router.post("", response_model=ReportOut, status_code=201)
async def create_report(
    request: Request,
    db: DbDep,
    settings: SettingsDep,
    product: Annotated[str, Form(min_length=2, max_length=120)],
    expired_on: Annotated[date, Form(alias="expiredOn")],
    store_id: Annotated[str | None, Form(alias="storeId")] = None,
    new_store_name: Annotated[str | None, Form(alias="newStoreName", max_length=120)] = None,
    new_store_lat: Annotated[float | None, Form(alias="newStoreLat", ge=-90, le=90)] = None,
    new_store_lng: Annotated[float | None, Form(alias="newStoreLng", ge=-180, le=180)] = None,
    new_store_address: Annotated[str, Form(alias="newStoreAddress", max_length=200)] = "",
    new_store_kind: Annotated[StoreKind, Form(alias="newStoreKind")] = "minimarket",
    category: Annotated[str, Form(max_length=60)] = "Boshqa",
    note: Annotated[str, Form(max_length=600)] = "",
    author: Annotated[str, Form(max_length=60)] = "",
    lat: Annotated[float | None, Form(ge=-90, le=90)] = None,
    lng: Annotated[float | None, Form(ge=-180, le=180)] = None,
    init_data: Annotated[str, Form(alias="initData")] = "",
    website: Annotated[str, Form()] = "",
    photos: Annotated[list[UploadFile] | None, File()] = None,
):
    if website:
        raise HTTPException(400, "Spam")
    today = utcnow().date()
    if expired_on >= today or expired_on < today - timedelta(days=3 * 365):
        raise HTTPException(422, "Muddat o'tgan sana bo'lishi kerak (3 yil ichida)")

    if init_data:
        try:
            user = verify_init_data(settings.bot_token, init_data, settings.init_data_ttl)
        except ValueError as e:
            raise HTTPException(401, str(e)) from e
        reporter, source = f"tg:{user['id']}", "telegram"
        author = author or " ".join(filter(None, (user.get("first_name"), user.get("last_name"))))
    else:
        reporter, source = "ip:" + sha256(request.client.host if request.client else "?")[:32], "web"

    if store_id:
        if db.get(Store, store_id) is None:
            raise HTTPException(404, "Do'kon topilmadi")
        limit_key = store_id
    else:
        name = clean(new_store_name or "", 120)
        if len(name) < 2 or new_store_lat is None or new_store_lng is None:
            raise HTTPException(422, "Do'konni tanlang yoki yangi do'kon nomi va joyini kiriting")
        limit_key = f"new:{name.lower()}"

    if err := check_limits(db, reporter, limit_key):
        raise HTTPException(429, err)

    files = photos or []
    if len(files) != 2 and not (settings.allow_no_photos and not files):
        raise HTTPException(422, "Ikkita rasm kerak: mahsulot va muddat yozuvi")
    blobs = [await f.read(settings.max_photo_bytes + 1) for f in files]
    if any(len(b) > settings.max_photo_bytes for b in blobs):
        raise HTTPException(413, "Rasm hajmi juda katta")
    exts = [image_ext(b) for b in blobs]
    if None in exts:
        raise HTTPException(415, "Faqat JPEG, PNG yoki WEBP rasm")
    hashes = [sha256(b) for b in blobs]
    if len(set(hashes)) != len(hashes) or (hashes and known_photos(db, hashes)):
        raise HTTPException(409, "Bu rasm avval yuborilgan")

    if not store_id:
        store = Store(
            id=f"u{utcnow().strftime('%y%m%d%H%M%S%f')}", name=name, kind=new_store_kind, lat=new_store_lat,
            lng=new_store_lng, address=clean(new_store_address, 200) or "Manzil ko'rsatilmagan",
            district="Yangi qo'shilgan", custom=True,
        )
        db.add(store)
        db.flush()
        store_id = store.id

    settings.media_dir.mkdir(parents=True, exist_ok=True)
    urls = []
    for blob, ext, h in zip(blobs, exts, hashes, strict=True):
        (settings.media_dir / f"{h}.{ext}").write_bytes(blob)
        urls.append(f"/media/{h}.{ext}")

    report = Report(
        store_id=store_id, product=clean(product, 120), category=clean(category, 60) or "Boshqa",
        expired_on=expired_on, source=source, note=clean(note, 600), author=clean(author, 60) or "Anonim",
        reporter_key=reporter, limit_key=limit_key, photos=urls, lat=lat, lng=lng,
    )
    db.add(report)
    db.get(Store, store_id).reports_total += 1
    db.flush()
    db.add_all(PhotoHash(sha256=h, report_id=report.id) for h in hashes)
    db.commit()
    return report
