# SesReport

Do'konlardagi muddati o'tgan mahsulotlar haqida iste'molchilar xabar beradigan, do'konlarga
ishonch darajasi beradigan va aksiyalarni ko'rsatadigan platforma.

Batafsil reja: [docs/PLAN.md](docs/PLAN.md) · Xulosa: [docs/PROJECT_SUMMARY.md](docs/PROJECT_SUMMARY.md) ·
Dizayn tizimi: [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) · Tayyor promt: [docs/DESIGN_PROMPT.md](docs/DESIGN_PROMPT.md)

> **Demo rejim:** backend hali yo'q. Sayt ma'lumotlarni brauzerda (localStorage) saqlaydi,
> bot esa `bot/data/reports.json` faylida.

## Sayt

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm test         # vitest
```

| Sahifa | Nima |
|---|---|
| `/` | Bosh sahifa (Sifat nazorati + Click & Collect vitrinasi) |
| `/market` | **Click & Collect Bozor** — do'konlar katalogi, MarketPlus, savat va oldindan bronlar (`Mening bronlarim`) |
| `/map` | Yaqin do'konlar xaritasi |
| `/report` | Shikoyat yuborish (4 qadam) |
| `/reports`, `/promos` | Shikoyatlar lentasi, 50% aksiyalar (to'g'ridan-to'g'ri bron qilish bilan) |
| `/admin` | Moderatsiya paneli (demo kirish) |
| `/cabinet` | **Do'kon egasi kabineti** — bronlarni qabul qilish ("Tayyor" va PIN bilan topshirish), katalog, Oylik Obuna / Pay-per-post (50% aksiya) va MarketPlus |
| `/tg` | Telegram Web App (Do'konlar, Bron katalogi, Aksiyalar, Shikoyat) |

`/admin` sahifasidagi **Demo bazani tiklash** tugmasi hamma narsani boshlang'ich holatga qaytaradi.

## Telegram bot

```bash
cd bot
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
cp .env.example .env        # BOT_TOKEN, ADMIN_IDS, WEBAPP_URL ni to'ldiring
.venv/bin/python -m app.main
.venv/bin/python -m pytest  # testlar
```

- `WEBAPP_URL` — sayt joylashgan **HTTPS** manzil (lokalda: `cloudflared tunnel --url http://localhost:5173`
  yoki ngrok). Bo'sh bo'lsa bot Web App tugmasisiz ishlaydi.
- `ADMIN_IDS` — moderatorlar Telegram ID lari; ular yangi xabarlarni inline tugmalar bilan tasdiqlaydi,
  `/pending` va `/stats` buyruqlari ham ularga ochiq.

## Deploy

```bash
cp bot/.env.example bot/.env
docker compose up -d --build   # sayt: http://localhost:8080
```

## Backend (FastAPI) — not wired to the frontend yet

```bash
cd backend
python3.12 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
cp .env.example .env            # set ADMIN_TOKEN
.venv/bin/uvicorn app.main:create_app --factory --reload --port 8000
.venv/bin/python -m pytest -q
```

Docs: http://localhost:8000/docs. SQLite by default; set `DATABASE_URL` for PostgreSQL. Demo data matches the frontend mock.

| Endpoint | Access |
|---|---|
| `GET /api/stores?lat=&lng=&radiusKm=&grade=&q=`, `GET /api/stores/{id}` (+ `/products`, `/reports`, `/promos`) | public |
| `GET /api/products?storeId=&category=&marketPlus=&discount50=&q=` | public |
| `POST /api/reservations`, `GET /api/reservations/{id}`, `POST /api/reservations/{id}/pay\|extend\|cancel` | public |
| `GET /api/reports?status=&storeId=`, `GET /api/reports/{id}`, `GET /api/promos` | public |
| `POST /api/reports` (multipart: 2 photos, `storeId` or `newStore*`, optional Telegram `initData`) | public, rate-limited |
| `/api/owner/*` — store, subscription (PRO / expire), products (50% tariff check), reservations (ready / PIN complete), reports, promos | `X-Owner-Token` |
| `/api/admin/*` — queue, verify/reject, owner tokens, stats, reset-demo | `Authorization: Bearer ADMIN_TOKEN` |
