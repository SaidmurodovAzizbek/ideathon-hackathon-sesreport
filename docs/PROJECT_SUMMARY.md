# SesReport — loyiha xulosasi

> Manbalar: `README.md`, `docs/PLAN.md`, `docs/VIDEO_SCENARIO.md`, `docker-compose.yml`,
> `.github/workflows/ci.yml`, `frontend/src`, `bot/app`. Holat: 2026-12-15.

## 1. G'oya bir gapda

Iste'molchi do'kon tokchasida **muddati o'tgan mahsulotni** ko'radi → Telegram bot yoki sayt orqali
**2 ta jonli rasm** bilan xabar beradi → moderator tasdiqlaydi → do'konning **ishonch balli (0–100, A/B/C/D)**
hamma uchun ochiq xaritada o'zgaradi. Halol do'konlar esa shikoyatga javob berib (+1) va muddati yaqin
mahsulotni **aksiyaga** qo'yib (+2) ishonchini qaytaradi.

Shior: *"Muddati o'tganmi? Suratga ol. Xabar ber."*

## 2. Kim uchun, nima beradi

| Rol | Nima qiladi | Qayerda |
|---|---|---|
| Iste'molchi | Shikoyat yuboradi, xaritada ishonchli do'konni topadi, aksiyalarni ko'radi | Bot, Web App (`/tg`), sayt (`/report`, `/map`) |
| Moderator | Shikoyatni tasdiqlaydi / sabab bilan rad etadi | Bot (inline tugmalar), sayt `/admin` |
| Do'kon egasi | Shikoyatga javob beradi, aksiya qo'yadi | Sayt `/cabinet` |

## 3. Domen modeli

- **Store** — nom, turi (supermarket/minimarket/nonvoyxona/dorixona), manzil, koordinata, `trust`, `trend`.
- **Report** — do'kon, mahsulot, kategoriya, `expiredOn`, 2 rasm, izoh, holat `pending → verified | rejected`, manba `telegram | web`, do'kon javobi.
- **Promo** — eski/yangi narx, yaroqlilik sanasi, aksiya tugash vaqti, soni.
- **Ishonch balli:** boshlang'ich 80; tasdiqlangan shikoyat −5…−15 (`5 + kechikkan_kun/7`);
  javob +1, aksiya +2; darajalar **A ≥85, B 70–84, C 50–69, D <50**.
  (Rejada 90 kunlik yarim yemirilish bor — kodda hali yo'q.)

## 4. Arxitektura (hozirgi demo)

```
Foydalanuvchi ─► Telegram bot (aiogram 3, FSM) ◄── Admin (inline tasdiqlash)
     │                │ ▲
     │ Web App        │ │ POST /api/webapp/report  (initData imzosi + 2 rasm, FormData)
     ▼                ▼ │
React sayti / Web App (Vite, Framer Motion, Leaflet)
     │
     ▼
Sayt: localStorage "baza" (db.ts)   ·   Bot: bot/data/reports.json
                 ──► keyingi bosqich: FastAPI + PostgreSQL/PostGIS + MinIO
```

- **Backend yo'q (ataylab).** Sayt holati `frontend/src/api/db.ts` da (localStorage + `useSyncExternalStore`,
  tablar orasida `storage` hodisasi bilan sinxron). Bot `JsonStorage` ga yozadi.
  Ikkalasining interfeysi API ga almashtirishga tayyor.
- **Web App → bot**: `sendData` 4 KB limiti tufayli rasmlar bot ichidagi aiohttp serverga
  (`bot/app/web.py`, port 8081) yuboriladi; Telegram `initData` imzosi, 24 soat TTL va
  "rasm oxirgi 15 daqiqada olingan" sharti tekshiriladi.
- **Deploy**: `docker compose` — `web` (nginx, SPA + `/api` → `bot:8081` proksi) va `bot`. Web App uchun HTTPS majburiy.
- **CI**: GitHub Actions — frontend (lint, vitest, build), bot (pytest).

## 5. Texnologiyalar

| Qism | Stack |
|---|---|
| Frontend | React 19, Vite 6, TypeScript 5.8, React Router 7, Framer Motion 12, React Leaflet 5 (OSM plitkalar) |
| Bot | Python 3.12, aiogram 3, aiohttp |
| Test | vitest (ishonch balli, antispam, util), pytest (geo, sana, antispam, saqlash, Web App, web) |
| Infra | Docker, nginx, docker compose, GitHub Actions |

## 6. Sahifalar

| Yo'l | Mazmun |
|---|---|
| `/` | Hero (animatsiyali etiketka + shtamp), statistika, "3 qadam", A–D shkala, TOP/PAST 5, so'nggi shikoyatlar, aksiyalar, Telegram bloki |
| `/map` | Chapda ro'yxat (qidiruv, A–D filtr, masofa), o'ngda Leaflet xarita, rangli pinlar, "meni top" |
| `/store/:id` | Ishonch o'lchagichi (gauge), statistika, tablar, minixarita |
| `/report` | 4 qadamli wizard: Joy → Rasmlar (jonli kamera) → Mahsulot (kechikish avto hisob) → Tasdiqlash (chek) |
| `/reports`, `/promos` | Lenta va aksiyalar (filtrlar bilan) |
| `/admin` | Moderatsiya navbati, ball ta'siri oldindan, A/R klaviatura, "Demo bazani tiklash" |
| `/cabinet` | Do'kon egasi: javob berish, aksiya qo'shish (jonli preview) |
| `/tg` | Telegram Web App: sayt qobig'isiz, pastki tab-bar, bottom sheet, haptic |

## 7. Himoya / antispam

- Bir do'konga kuniga 1 ta, jami kuniga 5 ta shikoyat (sayt va bot).
- Takroriy rasm (`file_unique_id`), tezlik cheklovi (middleware).
- Saytda honeypot maydon va "4 soniyadan tez to'ldirildi" tekshiruvi.
- Faqat **jonli kamera** (galereya emas), har kadrga vaqt + koordinata shtampi.
- Sana validatsiyasi: kelajakdagi sana va 3 yildan eski sana rad etiladi.

## 8. Bosqichlar holati

| # | Bosqich | Holat |
|---|---|---|
| 1 | Frontend + dizayn tizimi | ✅ |
| 2 | Telegram bot + Web App | ✅ demo (uz/ru tanlash — yo'q) |
| 3 | Moderatsiya + kabinet | ✅ demo (haqiqiy auth — yo'q) |
| 4 | Testlar, antispam, Docker, CI | ✅ (serverga joylash — HTTPS domen kutilmoqda) |
| 5 | FastAPI + PostgreSQL/PostGIS + MinIO | ⏸ keyinroq |

## 9. Ochiq masalalar / keyingi qadamlar

1. Backend (FastAPI) — `db.ts` va `storage.py` ni API chaqiruvlariga almashtirish.
2. Haqiqiy autentifikatsiya (Telegram Login) — admin va kabinet hozir "demo kirish".
3. Ishonch ballining vaqt bilan tiklanishi (90 kunlik half-life) — rejada bor, kodda yo'q.
4. HTTPS domenga deploy (Web App uchun shart).
5. i18n (uz/ru).
6. Bosh sahifadagi statistika raqamlari demo (sun'iy qo'shimcha bilan) — taqdimotda haqiqiy deb aytilmasin.

## 10. Taqdimot (VIDEO_SCENARIO.md qisqacha)

90 soniya, 10 sahna: hero shtampi → logo/ticker → bot oqimi (lokatsiya → do'kon) → jonli kamera +
avtomatik kechikish → yangi do'kon qo'shish → moderatsiya (39 → 33 ball) → xarita A–D →
kabinet (javob +1, aksiya +2) → arxitektura → yakun "YAROQLI" shtampi.
Yozishdan oldin: `/admin` da bazani tiklash, har dubl uchun boshqa do'kon (kunlik limit), 1440 px kenglik.
