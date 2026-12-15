# Tayyor promt — "Etiketka / Chek" dizaynini yangi loyihada qo'llash

> Qanday ishlatiladi: pastdagi bloklardan birini to'liq nusxalang, `{{...}}` joylarini to'ldiring va
> AI yordamchiga (Claude, Cursor va h.k.) yuboring. Batafsil izoh: [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
>
> - **A — To'liq promt**: yangi loyihani noldan boshlash uchun.
> - **B — Qisqa promt**: mavjud loyihaga uslubni qo'shish yoki bitta sahifa uchun.

---

## A. To'liq promt

```text
Sen tajribali frontend dizayner-dasturchisan. Quyidagi loyiha uchun frontend yarat,
"Etiketka / Chek" dizayn tizimiga QAT'IY amal qilgan holda.

## Loyiha
- Nomi: {{LOYIHA_NOMI}}
- G'oya (1 gap): {{NIMA_QILADI}}
- Foydalanuvchilar va rollar: {{ROLLAR, masalan: mijoz, admin, biznes egasi}}
- Asosiy obyektlar: {{DOMEN, masalan: Buyurtma, Restoran, Sharh}}
- Asosiy "baho" yoki "holat" tizimi: {{masalan: A/B/C/D ishonch, yoki 1–5 yulduz, yoki pending/approved/rejected}}
- Sahifalar: {{masalan: / (landing), /list, /item/:id, /new (wizard), /admin, /cabinet}}
- Til: {{o'zbek / rus / ingliz}}; ohang — qisqa, buyruq shaklida ("Suratga ol. Xabar ber.")

## Stack
- React + TypeScript + Vite, React Router, Framer Motion. Xarita kerak bo'lsa react-leaflet.
- Tailwind va UI-kit ISHLATMA. Bitta `src/index.css` — butun dizayn tizimi CSS o'zgaruvchilari bilan.
- Nomlash BEM-ga yaqin: `.block`, `.block__elem`, `.block--mod`. Holatlar `aria-pressed`, `aria-current`,
  `aria-selected`, `data-state` orqali stil qilinsin.
- Ikonkalar — inline SVG (stroke 2.2–2.4, round cap/join), kutubxona yo'q.
- Backend yo'q bo'lsa: `api/db.ts` — sof funksiyalar (vitest bilan testlanadi) + localStorage'dagi reaktiv
  ombor (`useSyncExternalStore`, `storage` hodisasi bilan tablar sinxroni) + seed `mock.ts` + "Demo bazani tiklash" tugmasi.

## Dizayn falsafasi
1. JISMONIY METAFORA: har bir UI element shu sohadagi real buyumga o'xshasin. Bu loyiha uchun metaforalar:
   - Asosiy obyekt = {{masalan: mahsulot etiketkasi / ofitsiant cheki / bilet}}
   - Tasdiq/natija = rezina SHTAMP ("{{TASDIQ_SO'ZI}}", "{{RAD_SO'ZI}}")
   - Forma yakuni = kassa CHEKI / kvitansiya
   - Jonli hodisalar = kassa lentasi (TICKER)
   - Aksiya/narx = osilgan narx yorlig'i
2. ILIQ NEO-BRUTALIZM: 2px qora chiziq, blur'siz qattiq soya, katta radius, pill tugmalar, krem qog'oz fon + noise.
3. HARAKAT = MA'NO: har bir animatsiya hodisani bildirsin (shtamp urilishi, yorliq chayqalishi, karta chiqib ketishi).

## Tokenlar (aynan shular, kerak bo'lsa faqat urg'u ranglarini moslashtir)
:root {
  --paper:#f4efe6; --paper-2:#ebe3d3; --card:#fffaf1;
  --ink:#16130f; --ink-2:#5a5248; --ink-3:#8f8679;
  --alarm:#ff4d1f; --alarm-soft:#ffd9cc;      /* asosiy urg'u, xavf, CTA */
  --fresh:#129a5b; --fresh-soft:#c8ebd6;      /* yaxshi, tasdiq */
  --mustard:#f2b31b; --mustard-soft:#fbe6ad;  /* ogohlantirish, highlight, aksiya */
  --lime:#8dbb1e; --sky:#7fb4e8;
  --f-display:'Unbounded','Arial Black',sans-serif;          /* 500/700/900 */
  --f-body:'Bricolage Grotesque',system-ui,sans-serif;       /* 400/600/800 */
  --f-mono:'JetBrains Mono',ui-monospace,monospace;          /* 400/700 */
  --bw:2px; --shadow:4px 4px 0 var(--ink); --shadow-lg:8px 8px 0 var(--ink);
  --r:14px; --gutter:clamp(16px,4vw,48px); --maxw:1240px;
}
- Sof #fff / #000 ishlatma. Gradient tugma, glassmorphism, blur soya — TAQIQ.
- Holat/baho ranglari bitta TS xaritadan: `gradeColor = { A: fresh, B: lime, C: mustard, D: alarm }`.
- body::before — fixed SVG feTurbulence noise, mix-blend-mode multiply, opacity .35 (qog'oz donadorligi).
- Xarita bo'lsa plitkalarga: filter: grayscale(1) sepia(.28) contrast(.92) brightness(1.04).

## Tipografiya
- Hero h1: display 900, clamp(44px,7.6vw,104px), line-height .9, letter-spacing -0.05em, 3–4 qisqa qator,
  bitta qator --alarm rangida, bitta so'z ustidan qo'lda chizilgan SVG chiziq (pathLength animatsiya).
- h2: display 700, clamp(32px,5vw,60px), DOIM 2 qator: 1-qator qora, 2-qator rangli.
- Raqam, sana, ID, narx, masofa, meta — FAQAT mono yoki display. Label'lar: mono, 11–13px, UPPERCASE, letter-spacing .06em.
- Footer: ekran kengligidagi ulkan logo, clamp(56px,15vw,210px), letter-spacing animatsiyasi.

## Komponentlar (barchasini yarat)
Bazaviy: .btn (hover: translate(-2px,-2px)+soya 6px; active: translate(3px,3px)+soya 1px),
.btn--alarm, .btn--ink (qora tugma, soyasi QIZIL), .btn--sm, .chip (aria-pressed → qora), .card,
.eyebrow (mono pill + pulsatsiyalanuvchi qizil nuqta), .search / forma input (focus = box-shadow 3px 3px 0 var(--alarm), outline yo'q),
.tabs/.tab (faol pill Framer `layoutId` bilan suzadi), .empty (dashed), .skeleton (shimmer), kbd.
Metafora: .stamp (display 900, uppercase, 4px rangli ramka, mix-blend multiply, SVG noise mask-image — yeyilgan siyoh,
-14° burilgan), .grade (doira shtamp, ichida dashed doira, -8°, sm/lg), .status (qiyshiq yorliq rotate 3deg; rejected — chizilgan),
.ptag (osilgan narx yorlig'i: tepada teshik, transform-origin top, burchakda qizil "-N%" doira, eski narx qizil chiziq bilan),
.receipt (dashed ramka, mono sarlavha + vaqt, qatorlar: label ···· qiymat, pastda kichik ogohlantirish),
.ticker (qora lenta, mono uppercase, marquee 50s, hover'da pauza, ro'yxat 2 marta takrorlanadi),
Barcode (seed'li psevdo-tasodifiy chiziqlar), Gauge (SVG yarim doira, shkala chiziqlari, pathLength = qiymat/100, raqam sanab chiqadi).
Struktura: sticky .nav (88% shaffof + blur, pastki chiziq, logo belgisi -6° burilgan kvadrat, hover'da wobble; mobil — burger,
menyu display shriftida katta), .section va .section--ink almashinuvi, .section__head (chapda h2, o'ngda 440px matn yoki tugma),
.stats (bitta karta ichida 4 ustun, ichki chiziqlar), .steps (konturli ulkan raqamlar -webkit-text-stroke 2px var(--mustard)),
.board__row (#rank · nom/sub · baho, dashed ajratgich), wizard progress (doiralar + to'ladigan chiziq, data-state now/done).
Rasm yo'q joylar: repeating-linear-gradient(-45deg, tone 0 14px, quyuqroq 14px 28px) naqsh.

## Animatsiyalar (Framer Motion)
- Yagona easing [0.2,0.8,0.2,1]; raqamlar uchun [0.16,1,0.3,1].
- Reveal: opacity 0,y 32 → whileInView, viewport once, margin -60px, 0.7s.
- Sahifa o'tishi: App'da <AnimatePresence mode="wait"> + <Routes key={pathname}>; main: y 24 → 0, exit y -16.
- Hero sarlavha: har qator overflow hidden, ichki span y '110%' → '0%', 0.12s kaskad.
- Hero o'ng tomonda INTERAKTIV METAFORA OBYEKTI: kursorga qarab 3D egiladi (useSpring+useTransform),
  har 4.2s da keyingi namunaga almashadi (spring 120/18, chiqishda burilib ketadi), ustiga shtamp urilib tushadi
  (scale 3→1, rotate -30→-14, spring 400/14), yonida suzuvchi teglar (y: [0,-8,0] cheksiz).
- Karta gridi: variants + custom index, rotate -1.5 → 0, kaskad (i%6)*0.06; whileHover y -4.
- Narx yorlig'i: rotate [-14,6,-3,1.5,0] (chayqalib to'xtaydi), hover'da kichik chayqalish.
- Counter: 0 dan sanash (useMotionValue + animate, useInView once).
- Parallaks: useScroll target → x '6%' → '-6%'.
- Xato xabari: x [0,-6,6,-3,0] silkinish. Qaror qilingan karta: exit x ±120, rotate ±4 + ustida shtamp.
- Wizard qadamlari: yo'nalishga qarab x 40*dir, AnimatePresence mode="wait".
- CSS keyframes: pulse, marquee, wobble, ring (xavfli element atrofida halqa), bob, shimmer.
- @media (prefers-reduced-motion: reduce) — hammasini o'chir.

## Landing sahifa ritmi
1) Hero 2 ustun (1.15fr/.85fr): eyebrow (jonli hisob) + h1 + lead (max 520px, ichida <b> urg'u) + 3 CTA (alarm, oddiy, o'q bilan).
2) Statistika kartasi hero'ga margin-top -24px bilan yopishgan, 4 ta Counter.
3) "Qanday ishlaydi" — section--ink, 3 qadam, parallaks.
4) Asosiy tushuncha (baho shkalasi: 4 karta, to'ladigan bar) + TOP 5 / PAST 5 reyting.
5) So'nggi kontent — 3 karta + "Barchasi →".
6) Ikkinchi qiymat taklifi — --paper-2 fon, yuqori/pastki 2px chiziq.
7) Kanal CTA — section--ink, telefon maketi (chat pufakchalari).
8) Footer — ulkan logo, havolalar, mono meta qator.

## Kombinatsion fishkalar (albatta qo'sh)
- Har qanday qaror natijasi = shtamp urilishi.
- Forma oxirida tasdiqlash = chek/kvitansiya ko'rinishi.
- Nav ostida jonli hodisalar tickeri.
- Bitta baho xaritasidan: doira-shtamp, chip-filtr, xarita pini, progress bar — hammasi bir xil rangda.
- Harakat ta'siri oldindan: admin tugmasi yonida "39 → 33" kabi.
- Gamifikatsiya nishonlari: "+1", "+2" — qiyshiq qizil pill.
- Eski qiymat (narx/sana) ustidan animatsiyali qizil chiziq.
- Jonli indikatorlar: qizil pulsatsiya (jonli), yashil halqa (ulangan), sariq (kutilmoqda).

## Responsive va a11y
- Breakpointlar: 860px (nav → burger, ko'p ustun → 1), 520px (forma qatorlari 1 ustun). O'lchamlar clamp() bilan.
- Gridlar: repeat(auto-fill, minmax(270–290px, 1fr)), gap 22px.
- Mobil ilova rejimi kerak bo'lsa: max-width 560px, pastki suzuvchi qora tab-bar (soyasi qizil, faol pill sariq, layoutId),
  bottom sheet (drag="y", grip), 100dvh, env(safe-area-inset-bottom).
- aria-label, aria-pressed, aria-current, aria-expanded; klaviatura bilan ishlash; kontrast — siyoh krem ustida.

## Natija
1. Avval `index.css` (tokenlar → baza → komponentlar → sahifalar tartibida, bo'limlar sharh bilan ajratilgan).
2. `components/bits.tsx` (Reveal, Counter, Page, Grade, Barcode, Icon), `components/Layout.tsx` (Nav, Ticker, Footer),
   domen kartalari, hero metafora obyekti.
3. `lib/util.ts` (baho funksiyasi, rang/label xaritalari, sana/pul formatlash), `api/` (types, mock, db).
4. Sahifalar. Keyin `npm run build` va testlar o'tishini tekshir.
Hech qanday "generic" SaaS ko'rinishi bo'lmasin: agar biror element oddiy oq karta + ko'k tugmaga o'xshab qolsa — uni metaforaga aylantir.
```

---

## B. Qisqa promt (mavjud loyiha / bitta sahifa)

```text
Ushbu {{sahifa/komponent}}ni "Etiketka / Chek" uslubida qayta yoz:
- Krem qog'oz fon (#f4efe6) + noise, kartalar #fffaf1, siyoh #16130f (sof qora/oq emas).
- 2px qora chiziq, blur'siz qattiq soya 4px 4px 0 #16130f, radius 14px, pill tugmalar
  (hover: -2px siljib soya kattalashadi; active: +3px "bosiladi").
- Urg'u: #ff4d1f (xavf/CTA), #129a5b (yaxshi), #f2b31b (ogohlantirish/aksiya) va ularning -soft variantlari.
- Shriftlar: Unbounded (sarlavha/raqam, 900, letter-spacing -0.05em), Bricolage Grotesque (matn),
  JetBrains Mono (sana, ID, narx, UPPERCASE label'lar).
- Metafora: holat = qiyshiq rezina shtamp (noise mask, multiply), natija = kassa cheki, narx = osilgan yorliq,
  jonli hodisa = ticker lenta. Sohaga mos buyumni o'zing tanla: {{SOHA}}.
- Framer Motion: easing [0.2,0.8,0.2,1]; Reveal (y 32 → 0, whileInView once); shtamp urilishi (scale 3→1, spring 400/14);
  kartalar kaskadi (rotate -1.5 → 0); faol tab/nav ostida layoutId pill; prefers-reduced-motion hurmat qilinsin.
- Focus holati: outline o'rniga box-shadow 3px 3px 0 #ff4d1f.
- h2 doim 2 qator, 2-qatori rangli. Raqamlar faqat display yoki mono.
Tailwind/UI-kit ishlatma — CSS o'zgaruvchilari va BEM klasslar.
```

---

## To'ldirish namunasi (A promt uchun)

| Joy | Misol: restoran sharhlari platformasi |
|---|---|
| `{{LOYIHA_NOMI}}` | TaomCheck |
| `{{NIMA_QILADI}}` | Restoranlarning gigiyena va xizmat sifatini mijozlar sharhi asosida baholaydi |
| `{{ROLLAR}}` | mijoz, moderator, restoran egasi |
| `{{DOMEN}}` | Restoran, Sharh, Taklif (kun taomi) |
| Baho tizimi | A/B/C/D gigiyena darajasi |
| Asosiy obyekt metaforasi | ofitsiant cheki + stol raqami kartochkasi |
| `{{TASDIQ_SO'ZI}}` / `{{RAD_SO'ZI}}` | "TOZA" / "TEKSHIRUV" |
