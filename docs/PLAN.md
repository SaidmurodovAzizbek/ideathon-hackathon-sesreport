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

> Hozirgi qaror: **backend keyinroq**. Demo uchun hamma narsa backendsiz ishlaydi —
> sayt holatini brauzerda (`frontend/src/api/db.ts`, localStorage), bot esa JSON faylda saqlaydi.

### 1-bosqich — Frontend (website) ✅
- [x] Dizayn tizimi ("etiketka/chek" uslubi), animatsiyalar (Framer Motion)
- [x] Bosh sahifa, xarita, do'kon sahifasi, shikoyatlar lentasi, aksiyalar
- [x] Demo baza: admin qarori, do'kon javobi, yangi aksiya — darhol barcha sahifalarda
- [x] Saytdan shikoyat yuborish: 4 qadamli forma (do'kon → 2 rasm → ma'lumot → tasdiqlash)

### 2-bosqich — Telegram bot + Web App ✅ (demo)
- [x] aiogram 3: `/start`, menyu, `/help`, `/cancel`, `/my`
- [x] Shikoyat oqimi (FSM): lokatsiya → yaqin do'kon → mahsulot rasmi → muddat rasmi → nom → sana → tasdiqlash
- [x] Web App (`/tg`): xarita, do'kon kartasi (bottom sheet), aksiyalar, xabar formasi →
      `sendData` → bot rasmlarni so'raydi
- [x] Adminlarga bildirishnoma, inline tasdiqlash/rad etish (sabab bilan), foydalanuvchiga natija
- [ ] Til tanlash (uz/ru)

### 3-bosqich — Moderatsiya va do'kon kabineti ✅ (demo)
- [x] `/admin`: navbat, tasdiqlash/rad etish, ishonch baliga ta'sirni oldindan ko'rsatish, A/R tezkor tugmalar
- [x] `/cabinet`: shikoyatlarga javob (+1 ball), aksiya qo'shish jonli ko'rinish bilan (+2 ball), o'chirish
- [ ] Haqiqiy autentifikatsiya (Telegram login) — backend bilan

### 4-bosqich — Sifat, himoya, deploy ✅
- [x] Testlar: vitest (ishonch balli, antispam, util), pytest (geo, sana, antispam, saqlash, Web App ma'lumoti)
- [x] Antispam: bir do'konga kuniga 1 ta / jami 5 ta, takroriy rasm (file_unique_id), tezlik cheklovi
      (middleware), honeypot va "juda tez to'ldirish" tekshiruvi (sayt)
- [x] Docker (nginx + bot), docker-compose, GitHub Actions CI
- [ ] Serverga joylash (HTTPS domen kerak — Web App uchun majburiy)

### 5-bosqich — Backend (FastAPI) ⏸ keyinroq
- [ ] PostgreSQL + PostGIS, MinIO, Alembic
- [ ] `db.ts` va `bot/app/storage.py` ni API chaqiruvlariga almashtirish (interfeyslar tayyor)

## 4. Papkalar

```
sesreport/
├── docs/PLAN.md
├── frontend/        # website (1-bosqich)
├── bot/             # aiogram 3 bot
├── backend/         # FastAPI (keyinroq)
└── docker-compose.yml
```
