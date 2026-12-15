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
| `/` | Bosh sahifa |
| `/map` | Yaqin do'konlar xaritasi |
| `/report` | Shikoyat yuborish (4 qadam) |
| `/reports`, `/promos` | Shikoyatlar lentasi, aksiyalar |
| `/admin` | Moderatsiya paneli (demo kirish) |
| `/cabinet` | Do'kon egasi kabineti (demo kirish) |
| `/tg` | Telegram Web App |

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
