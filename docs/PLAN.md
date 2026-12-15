# SesReport — loyiha rejasi

> Do'konlardagi muddati o'tgan mahsulotlar haqida iste'molchilar shikoyat qiladigan,
> do'konlarga **ishonch darajasi** beradigan va vijdonli do'konlarga **aksiya** orqali
> imkon yaratadigan platforma.

## 1. Arxitektura

```
┌──────────────┐     ┌──────────────────┐     ┌───────────────┐
│ Telegram bot │────▶│                  │◀────│  Website      │
│ (aiogram 3)  │     │  FastAPI backend │     │  (React+Vite) │
│ + Web App    │────▶│  /api/v1         │     │  xarita, feed │
└──────────────┘     │                  │     └───────────────┘
                     │  PostgreSQL      │
                     │  + PostGIS       │──── S3/MinIO (rasmlar)
                     │  Redis (kesh)    │
                     └──────────────────┘
```

| Qism | Texnologiya |
|---|---|
| Backend | FastAPI, SQLAlchemy 2 (async), Alembic, Pydantic v2 |
| Ma'lumotlar bazasi | PostgreSQL + PostGIS (yaqin do'konlarni masofa bo'yicha qidirish) |
| Fayllar | MinIO / S3 (shikoyat rasmlari) |
| Frontend | React 18, Vite, TypeScript, Framer Motion, React Leaflet, React Router |
| Telegram | aiogram 3 (bot) + Telegram Web App (o'sha React kodidan alohida `/tg` sahifalar) |
| Deploy | Docker Compose, Nginx |

## 2. Asosiy tushunchalar (domen)

- **Store (do'kon)** — nomi, manzili, koordinatasi, turi, ishonch balli.
- **Report (shikoyat)** — do'kon, mahsulot nomi, yaroqlilik muddati, rasm(lar), izoh,
  holat: `pending → verified | rejected`, manba: `telegram | web`.
- **Promo (aksiya)** — do'kon o'z mahsulotini chegirma narxda qo'yadi
  (muddati yaqinlashgan mahsulotlar uchun ham — isrofni kamaytiradi).
- **Trust score (ishonch darajasi)** — 0–100:
  - boshlang'ich 80;
  - har bir **tasdiqlangan** shikoyat −(5…15), og'irligi muddat qancha o'tganiga bog'liq;
  - vaqt o'tishi bilan jarima kamayadi (90 kunlik yarim yemirilish);
  - aksiya qo'yish va shikoyatga javob berish +bonus;
  - darajalar: **A (85+)**, **B (70–84)**, **C (50–69)**, **D (<50)**.

## 3. Bosqichlar

### 1-bosqich — Frontend (website) ✅ boshlandi
- [x] Loyiha skeleti (Vite + React + TS), dizayn tizimi (o'ziga xos "chek/etiketka" uslubi)
- [x] Bosh sahifa: hero, animatsiyali statistika, qanday ishlaydi, top/past do'konlar
- [x] Xarita sahifasi: yaqin do'konlar, ishonch darajasi bo'yicha rangli markerlar, ro'yxat + filtr
- [x] Do'kon sahifasi: ishonch balli, shikoyatlar tarixi, aksiyalar
- [x] Shikoyatlar lentasi (feed)
- [x] Aksiyalar sahifasi
- [ ] Hozircha mock ma'lumotlar (`src/api`) — 2-bosqichda FastAPI ga ulanadi

### 2-bosqich — Backend (FastAPI)
- [ ] Docker Compose: postgres+postgis, redis, minio
- [ ] Modellar + Alembic migratsiyalar: stores, reports, report_photos, promos, users, store_owners
- [ ] Endpointlar:
  - `GET /stores/nearby?lat&lng&radius` · `GET /stores/{id}`
  - `GET /reports` (feed, filtr) · `POST /reports` (multipart, rasm bilan)
  - `GET /promos` · `POST /promos` (do'kon egasi)
  - `POST /moderation/reports/{id}/verify|reject`
- [ ] Trust score hisoblash servisi (shikoyat holati o'zgarganda qayta hisoblash)
- [ ] Auth: Telegram login (initData tekshiruvi) — web va bot uchun bitta mexanizm
- [ ] Rasm yuklash, EXIF orqali sana/joyni tekshirish, takroriy rasm (hash) aniqlash

### 3-bosqich — Telegram bot + Web App
- [ ] `/start`, til tanlash (uz/ru)
- [ ] Shikoyat oqimi (FSM): lokatsiya → yaqin do'konni tanlash → mahsulot rasmi →
      muddat yozilgan joy rasmi → mahsulot nomi/izoh → tasdiqlash
- [ ] Web App: xarita va do'kon kartasi bot ichida (Telegram theme ranglari bilan)
- [ ] Bildirishnomalar: shikoyat holati o'zgarganda foydalanuvchiga xabar
- [ ] Do'kon egalari uchun: aksiya qo'shish, shikoyatga javob

### 4-bosqich — Moderatsiya va do'kon kabineti
- [ ] Admin panel: shikoyatlarni tasdiqlash/rad etish
- [ ] Do'kon egasi kabineti: profilni tasdiqlash, aksiyalar, statistika

### 5-bosqich — Sifat va ishga tushirish
- [ ] Testlar (pytest, vitest), CI
- [ ] Spamga qarshi: rate limit, bitta foydalanuvchi — bitta do'kon/kun cheklovi
- [ ] Deploy (VPS + Nginx + HTTPS)

## 4. Papkalar

```
sesreport/
├── docs/PLAN.md
├── frontend/        # website (1-bosqich)
├── backend/         # FastAPI (2-bosqich)
└── bot/             # aiogram bot (3-bosqich)
```
