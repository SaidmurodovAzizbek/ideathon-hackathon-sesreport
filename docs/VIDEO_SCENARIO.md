# SesReport — 90 soniyalik taqdimot videosi

**Format:** 1920×1080 (yoki telefon kadrlari uchun 9:16 ichki oyna), ovozli izoh (VO) + ekrandagi yozuvlar.
**Ovoz tezligi:** ~200 so'z / 90 s — xotirjam, lekin tez sur'atda. Fon musiqasi: past ovozli, ritmik.

| # | Vaqt | Ekranda (nima ko'rsatiladi) | Ovoz (VO) | Ekrandagi yozuv |
|---|---|---|---|---|
| 1 | 0:00–0:07 | Sayt bosh sahifasi: etiketka kartasi, ustiga **"MUDDATI O'TGAN"** shtampi tushadi (hero animatsiya). Yaqin plan. | "Do'kon tokchasida muddati o'tgan qatiq. Siz ko'rdingiz — lekin kimga aytasiz?" | — |
| 2 | 0:07–0:14 | Logo `ses·report` → kassa lentasi (ticker) yuguradi. | "SesReport — bir daqiqada xabar berish, do'konlarning ishonch darajasini esa hamma ko'radi." | **Telegram bot · Web App · Sayt** |
| 3 | 0:14–0:30 | **Telefon ekrani (bot):** `/start` → "📸 Xabar berish" → 📍 lokatsiya yuboriladi → yaqin do'konlar ro'yxati (A/B/C/D) → do'kon tanlanadi. | "Telegram botga lokatsiya yuborasiz — bot Buxorodagi eng yaqin do'konlarni ishonch darajasi bilan ko'rsatadi." | **1. Lokatsiya → do'kon** |
| 4 | 0:30–0:42 | **Web App, jonli kamera:** "JONLI" belgisi, shutter bosiladi → rasmda vaqt va koordinata shtampi ko'rinadi. Ikkinchi rasm — muddat yozilgan joy. Keyin sana kiritiladi → **"12 kun oldin muddati tugagan"** avtomatik chiqadi. | "Ikki rasm — faqat jonli kamera, galereya emas: har bir kadrga vaqt va joy muhrlanadi. Sanani kiritasiz — necha kun o'tgani o'zi hisoblanadi." | **2. Jonli kamera · avtomatik hisob** |
| 5 | 0:42–0:48 | Web App: "Do'kon ro'yxatda yo'qmi?" → xaritada pin jonli lokatsiyada paydo bo'ladi, nom yoziladi. | "Do'kon xaritada yo'qmi? Jonli lokatsiya bilan o'zingiz qo'shasiz." | **Yangi do'kon — bir bosishda** |
| 6 | 0:48–0:58 | **Admin (bot):** rasmlar + karta keladi → "✅ Tasdiqlash". Kesma: foydalanuvchiga "Xabaringiz tasdiqlandi" xabari. Kesma: saytdagi `/admin` paneli, **"39 → 33"** ball ta'siri, shtamp bilan karta chiqib ketadi. | "Har bir xabarni moderator tekshiradi. Tasdiqlansa — do'konning ishonch balli darhol tushadi, xabar beruvchiga esa natija keladi." | **3. Moderatsiya** |
| 7 | 0:58–1:08 | **Sayt:** `/map` — Buxoro xaritasi, rangli A–D markerlar, xavfli do'kon pulsatsiya qiladi → do'kon sahifasi, ishonch o'lchagichi aylanadi. | "Saytda — ochiq xarita: qaysi do'kon ishonchli, qaysi biridan ehtiyot bo'lish kerak, hammasi ko'rinib turadi." | **A · B · C · D** |
| 8 | 1:08–1:16 | **Do'kon kabineti:** shikoyatga javob (+1 ball) → aksiya qo'shish, narx yorlig'i chayqalib tushadi (+2 ball) → `/promos` sahifasi. | "Halol do'konlar ham yutadi: shikoyatga javob berib, muddati yaqin mahsulotni aksiyaga qo'yib — ishonchini qaytaradi." | **Javob +1 · Aksiya +2** |
| 9 | 1:16–1:25 | **Arxitektura sxemasi** (pastdagi diagramma) — bloklar ketma-ket yonadi. | "Ichida: React sayti va Telegram Web App, aiogram 3 bot. Web App rasmlarni Telegram imzosi bilan botga yuboradi. Spamga qarshi limitlar, takroriy rasm tekshiruvi, 67 ta avtomatik test, Docker va CI." | **React · aiogram 3 · Docker · CI** |
| 10 | 1:25–1:30 | Logo + bot nomi + sayt manzili. Fon: shtamp "YAROQLI". | "SesReport. Ko'rdingizmi — xabar bering." | **@sesreportbot** |

## 9-sahna uchun arxitektura sxemasi

```
 Foydalanuvchi ──► Telegram bot (aiogram 3) ◄──── Admin (inline tasdiqlash)
       │                 │  ▲
       │ Web App         │  │ /api/webapp/report  (initData imzosi, 2 rasm)
       ▼                 ▼  │
 React sayti / Web App (Vite, Framer Motion, Leaflet)
       │                 │
       ▼                 ▼
 Ishonch balli · antispam · JSON saqlash  ──►  keyingi bosqich: FastAPI + PostgreSQL/PostGIS
```

Slaydda 4 ta blok yetarli: **Foydalanuvchi/Telegram → Bot + API → Sayt/Web App → Ma'lumot (keyin PostgreSQL)**.

## Yozib olishdan oldin

- [ ] Telefonda bot oqimini 2–3 marta yozib oling (eng ravonini tanlang). Rasm uchun haqiqiy muddati o'tgan mahsulot yoki bosma etiketka tayyorlang.
- [ ] `/admin` da **"Demo bazani tiklash"** bosing — toza holatdan boshlang.
- [ ] Bir do'konga kuniga 1 ta xabar limiti bor — har dubl uchun boshqa do'kon tanlang.
- [ ] Brauzer kengligi 1440 px, zoom 100%; kursorni sekin harakatlantiring — animatsiyalar ko'rinsin.
- [ ] Bosh sahifadagi statistika raqamlari (1 299 shikoyat va h.k.) **demo** — videoda ularni haqiqiy natija sifatida aytmang.
- [ ] Ma'lumotlar hozir JSON/brauzerda saqlanadi — arxitekturada FastAPI + PostgreSQL ni **"keyingi bosqich"** deb ayting.
