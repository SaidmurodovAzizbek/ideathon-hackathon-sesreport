# SesReport

Do'konlardagi muddati o'tgan mahsulotlar haqida iste'molchilar xabar beradigan, do'konlarga
ishonch darajasi beradigan va aksiyalarni ko'rsatadigan platforma.

Batafsil reja: [docs/PLAN.md](docs/PLAN.md)

## Frontend (1-bosqich)

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173
```

Hozircha ma'lumotlar `frontend/src/api/mock.ts` dan olinadi; backend tayyor bo'lgach
`frontend/src/api/index.ts` FastAPI ga ulanadi. Telegram bot havolasi: `.env` → `VITE_TG_BOT_URL`.
