# "Etiketka / Chek" dizayn tizimi — qayta ishlatish qo'llanmasi

> SesReport frontendidan ajratib olingan shablon. Maqsad: keyingi loyihalarda xuddi shu his-tuyg'uni
> (qalin, o'ynoqi, "jismoniy" interfeys) tez qayta yaratish. Tayyor promt: [DESIGN_PROMPT.md](DESIGN_PROMPT.md).
> Manba kod: `frontend/src/index.css`, `components/bits.tsx`, `components/cards.tsx`, `components/HeroLabel.tsx`.

---

## 1. Asosiy falsafa (3 ta tamoyil)

1. **Jismoniy metafora.** Har bir UI elementi real dunyodagi buyumga o'xshaydi: mahsulot etiketkasi,
   kassa cheki, narx yorlig'i, rezina shtamp, kassa lentasi, shtrix-kod. Foydalanuvchi interfeysni
   "qog'oz ustida" ko'radi. → Yangi loyihada **o'z sohangizning buyumlarini** toping (2-bo'lim, 9-jadval).
2. **Neo-brutalizm, lekin iliq.** Qalin qora chiziq (2px), **blur'siz qattiq soya** (`4px 4px 0`),
   katta radius (14px) va pill tugmalar. Oq emas — **krem qog'oz** fon + donadorlik (noise). Sovuq emas, "qo'lda qilingan".
3. **Harakat = ma'no.** Animatsiya bezak emas, hodisani bildiradi: shtamp *urilib tushadi* (tasdiq),
   narx yorlig'i *chayqaladi* (osilgan), karta *chiqib ketadi* (hal qilindi), raqam *sanab chiqadi* (natija).

---

## 2. Dizayn tokenlari

```css
:root {
  /* Qog'oz va siyoh */
  --paper:   #f4efe6;  /* sahifa foni (krem) */
  --paper-2: #ebe3d3;  /* ikkinchi fon, bo'sh holat, trek */
  --card:    #fffaf1;  /* karta/forma foni — fondan sal oqroq */
  --ink:     #16130f;  /* asosiy matn, chiziq, soya (sof qora EMAS) */
  --ink-2:   #5a5248;  /* ikkinchi darajali matn */
  --ink-3:   #8f8679;  /* uzuq chiziqlar, o'chgan matn */

  /* Semantik ranglar (har biriga -soft juftlik) */
  --alarm: #ff4d1f;  --alarm-soft: #ffd9cc;   /* xavf, asosiy CTA, urg'u */
  --fresh: #129a5b;  --fresh-soft: #c8ebd6;   /* yaxshi, tasdiq, ishonchli */
  --mustard: #f2b31b; --mustard-soft: #fbe6ad; /* ogohlantirish, aksiya, highlight */
  --lime: #8dbb1e;                              /* oraliq daraja (B) */
  --sky:  #7fb4e8;                              /* "men", geolokatsiya */

  /* Shriftlar */
  --f-display: 'Unbounded', 'Arial Black', sans-serif;      /* sarlavha, raqam, baho */
  --f-body:    'Bricolage Grotesque', system-ui, sans-serif; /* matn */
  --f-mono:    'JetBrains Mono', ui-monospace, monospace;    /* sana, ID, label, meta */

  /* Geometriya */
  --bw: 2px;                          /* barcha chiziqlar qalinligi */
  --shadow:    4px 4px 0 var(--ink);  /* standart qattiq soya */
  --shadow-lg: 8px 8px 0 var(--ink);  /* hero / katta blok */
  --r: 14px;                          /* karta radiusi */
  --gutter: clamp(16px, 4vw, 48px);
  --maxw: 1240px;
}
```

**Rang qoidasi:** 1 ta asosiy urg'u (`--alarm`) + 2 ta semantik (`--fresh`, `--mustard`) + krem/siyoh.
Gradient yo'q (faqat chiziqli `repeating-linear-gradient` naqsh placeholderlarda). Ranglar daraja/holat
xaritasi orqali beriladi:

```ts
export const gradeColor = { A: 'var(--fresh)', B: 'var(--lime)', C: 'var(--mustard)', D: 'var(--alarm)' };
```

### Tipografiya shkalasi

| Rol | Shrift | O'lcham | Xususiyat |
|---|---|---|---|
| Hero h1 | display 900 | `clamp(44px, 7.6vw, 104px)` | `line-height .9`, `letter-spacing -0.05em` |
| Sahifa h1 | display 900 | `clamp(40px, 7vw, 88px)` | |
| h2 seksiya | display 700 | `clamp(32px, 5vw, 60px)` | 2 qatorga bo'linadi, 2-qator rangli |
| Katta raqam | display 900 | 36–64px | `-0.05em` |
| Body | body 400/600 | 17px / 1.5 | |
| Label / meta | mono, UPPERCASE | 11–13px | `letter-spacing .06em` |
| Footer logo | display 900 | `clamp(56px, 15vw, 210px)` | ekran kengligida "plakat" |

**Kombinatsiya:** display (qichqiradi) + mono (aniq ma'lumot: sana, ID, km, narx eski) + body (tushuntiradi).
Raqamlar va sanalar **har doim mono** yoki display — hech qachon body emas.

### Teksturalar

- **Qog'oz donadorligi:** `body::before` — fixed, SVG `feTurbulence` noise, `mix-blend-mode: multiply`, opacity .35.
- **Shtamp siyohi:** `.stamp` ga SVG noise `mask-image` — chekkalari "yeyilgan" rezina shtamp effekti.
- **Xarita:** `.leaflet-tile-pane { filter: grayscale(1) sepia(.28) contrast(.92) brightness(1.04) }` — xarita ham qog'ozga moslashadi.
- **Rasm o'rnini bosuvchi:** `repeating-linear-gradient(-45deg, tone 0 14px, darker 14px 28px)` chiziqli naqsh.

---

## 3. Komponentlar katalogi

### Bazaviy

| Klass | Tavsif | Holatlar |
|---|---|---|
| `.btn` | Pill, 2px chiziq, qattiq soya | hover: `translate(-2px,-2px)` + soya 6px; active: `translate(3px,3px)` + soya 1px ("bosiladi") |
| `.btn--alarm` / `--ink` / `--sm` | Asosiy CTA / qora (soyasi qizil!) / kichik | |
| `.chip` | Filtr tugmasi | `aria-pressed='true'` → qora fon |
| `.card` | Karta: card fon + chiziq + soya | |
| `.eyebrow` | Mono, uppercase pill + pulsatsiyalanuvchi nuqta | "jonli" holat |
| `.search`, `.form input` | 2px chiziq, focus'da **rangli qattiq soya** `3px 3px 0 var(--alarm)` (outline o'rniga) | |
| `.tabs` + `.tab` | Pill konteyner, faol tab ostida `layoutId` bilan suzuvchi qora pill | |
| `.empty` | Uzuq chiziqli (dashed) bo'sh holat | |
| `.skeleton` | Shimmer gradient | |
| `kbd` | Klaviatura tugmasi (admin hotkey) | |

### Metafora komponentlari (asosiy "imzo")

| Komponent | Real buyum | Qayerda ishlatiladi |
|---|---|---|
| `.label` + `HeroLabel` | Mahsulot etiketkasi (nom, ID, sana, shtrix-kod) | Hero demo, 3D egilish + karuselli almashish |
| `.stamp` | Rezina shtamp (qiyshiq, noise mask, multiply) | Tasdiq/rad natijasi, hero, yakuniy ekran |
| `.grade` | Doira shtamp (ichida uzuq doira, -8° burilgan) | A/B/C/D baho, sm/lg o'lchamlar |
| `.status` | Qiyshiq yorliq (rotate 3deg) | pending / verified / rejected (chizilgan) |
| `.ptag` | Osilgan narx yorlig'i (tepasida teshik, `transform-origin: top`) | Aksiyalar, chegirma doirasi `-%` |
| `.receipt` | Kassa cheki (dashed chiziq, nuqtali to'ldiruvchi qatorlar) | Wizard tasdiqlash qadami |
| `.ticker` | Kassa lentasi (marquee, qora fon, mono) | Nav ostida so'nggi hodisalar |
| `Barcode` | Shtrix-kod (seed bo'yicha barqaror psevdo-tasodif) | Etiketka |
| `.pkg` | Qadoq + qizil chiziq bilan o'chirilgan sana | Rasm yo'q kartada |
| `TrustGauge` | Spidometr/manometr (SVG, shkala chiziqlari) | Do'kon sahifasi |
| `.pin` | Tomchi-pin, ichida baho harfi; D uchun pulsatsiya halqasi | Xarita |
| `.phone` + `.bubble` | Telefon maketi, Telegram chat | Telegram promo bloki |

### Struktura komponentlari

| Klass | Tavsif |
|---|---|
| `.nav` | Sticky, 88% shaffof + `backdrop-filter: blur`, pastki 2px chiziq; logo belgisi -6° burilgan kvadrat |
| `.section` / `.section--ink` | Seksiya; qora variant (ichida karta foni `#221e19`, chiziq `--paper`) — ritm uchun almashtiriladi |
| `.section__head` | Chapda katta h2, o'ngda 440px tavsif yoki tugma (pastga tekislangan) |
| `.stats` | Bitta katta karta ichida 4 ustun, ichki chiziqlar bilan bo'lingan |
| `.steps` + `.step__n` | Katta konturli raqam `-webkit-text-stroke` (120px) |
| `.board__row` | Reyting qatori: `#rank · nom/sub · baho`, dashed ajratgich |
| `.mapview` | 400px yon panel + xarita, mobil'da xarita tepada 46dvh |
| `.wz-steps` | Wizard progress: doiralar + to'ladigan chiziq, holat `data-state=now/done` |
| `.sheet` | Bottom sheet (drag="y", grip) |
| `.tgapp__tabs` | Pastki suzuvchi tab-bar (qora, soyasi qizil, faol pill sariq) |
| `.cam` | To'liq ekran kamera: burchak ramkalari (sariq), REC belgisi, shutter, flash |
| `.footer__big` | Ekran kengligidagi ulkan logo, letter-spacing animatsiyasi |

---

## 4. Animatsiya retseptlari (Framer Motion)

Yagona easing: **`[0.2, 0.8, 0.2, 1]`** (yumshoq chiqish). Raqamlar uchun: `[0.16, 1, 0.3, 1]`.
Springlar: pill `stiffness 500, damping 38`; karta `120/18`; shtamp `400/14` (urilish).

```tsx
// 1. Reveal — ekranga kirganda paydo bo'lish (hamma joyda)
<motion.div initial={{ opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }}
  viewport={{ once: true, margin: '-60px' }}
  transition={{ duration: 0.7, delay, ease: [0.2, 0.8, 0.2, 1] }} />

// 2. Sahifa o'tishi — App'da <AnimatePresence mode="wait"> + Routes key={pathname}
<motion.main initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} />

// 3. Sarlavha qatorlari "niqob ostidan" chiqadi (.line { overflow: hidden })
const lineAnim = { hidden: { y: '110%' }, show: (i) => ({ y: '0%', transition: { delay: 0.1 + i * 0.12, duration: 0.8 } }) };

// 4. Qo'lda chizilgan chiziq (SVG pathLength 0 → 1) so'z ustidan
<motion.path d="M2 14 C 30 4, 60 18, 98 6" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} />

// 5. Shtamp urilishi
<motion.div className="stamp" initial={{ scale: 3, opacity: 0, rotate: -30 }}
  animate={{ scale: 1, opacity: 1, rotate: -14 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }} />

// 6. Osilgan yorliq chayqalishi (keyframes massiv)
animate={{ rotate: [-14, 6, -3, 1.5, 0], y: 0 }}  whileHover={{ rotate: [0, -2.5, 2, -1, 0] }}

// 7. Karta grid kaskadi (variants + custom index)
show: (i) => ({ opacity: 1, y: 0, rotate: 0, transition: { delay: (i % 6) * 0.06 } })   // hidden: rotate -1.5

// 8. Counter — 0 dan sanash (useMotionValue + animate, useInView once)
// 9. Gauge — SVG arc pathLength = score/100
// 10. Suzuvchi pill — faol nav/tab ostida <motion.span layoutId="navpill" />
// 11. 3D egilish — onPointerMove → useSpring(useTransform(mx, [-.5,.5], [-10,10]))
// 12. Parallaks — useScroll({ target }) → useTransform(progress, [0,1], ['6%','-6%'])
// 13. Xato silkinishi — animate={{ x: [0, -6, 6, -3, 0] }}
// 14. Qaror kartasi chiqib ketishi — exit={{ x: ok ? 120 : -120, rotate: ok ? 4 : -4 }}
// 15. Wizard qadamlari — yo'nalishga qarab x: 40 * dir
```

CSS animatsiyalar: `pulse` (jonli nuqta), `marquee` (ticker, hover'da pauza), `wobble` (logo hover),
`ring` (xavfli pin), `bob` (yangi pin), `livering` (GPS jonli), `shimmer` (skeleton).

**Majburiy:** `@media (prefers-reduced-motion: reduce)` da barcha animatsiyalarni o'chirish.

---

## 5. Layout va sahifa ritmi

Bosh sahifa "landing" ketma-ketligi (qayta ishlatiladigan skelet):

1. **Hero** — 2 ustun (1.15fr / .85fr): chapda eyebrow (jonli hisob) + 4 qatorli h1 + lead + 3 CTA; o'ngda **interaktiv metafora obyekti**.
2. **Stats** — hero'ga `margin-top: -24px` bilan "yopishgan" 4 ustunli raqamlar kartasi.
3. **Qanday ishlaydi** — `section--ink`, 3 qadam, konturli ulkan raqamlar, parallaks.
4. **Asosiy tushuncha** (bu yerda: A–D shkala) + TOP/PAST reyting.
5. **Jonli kontent** — so'nggi 3 karta + "Barchasi →".
6. **Ikkinchi qiymat** (aksiyalar) — `--paper-2` fon, yuqori/pastki chiziq.
7. **Kanal CTA** (Telegram) — `section--ink`, telefon maketi.
8. **Footer** — ulkan logo + havolalar + mono meta.

Qoidalar:
- Och / qora seksiyalar almashadi → ritm.
- h2 doim 2 qator: 1-qator qora, 2-qator rangli (`<br/><span style="color: var(--alarm)">`).
- Grid: `repeat(auto-fill, minmax(270–290px, 1fr))`, gap 22px.
- Breakpointlar: 860px (nav → burger, 2 ustun → 1), 520px (forma qatorlari).
- O'lchamlar `clamp()` bilan — media query kamroq.
- Mobil-first ilova (`/tg`): max 560px, pastki suzuvchi tab-bar, bottom sheet, haptic.

---

## 6. Kombinatsion g'oyalar (eng kuchli "fishkalar")

| Kombinatsiya | Natija |
|---|---|
| **Shtamp + holat** | Har qanday qaror (tasdiq/rad/to'landi/yuborildi) shtamp urilishi bilan ko'rsatiladi |
| **Chek + tasdiqlash qadami** | Forma oxirida "kvitansiya": nuqtali qatorlar, mono sarlavha va vaqt, pastda kichik ogohlantirish |
| **Ticker + jonli ma'lumot** | Nav ostida so'nggi hodisalar lentasi — sayt "tirik" ko'rinadi |
| **Baho harfi + rang + shakl** | A/B/C/D: doira-shtamp, xarita pini, filtr chipi, progress bar — bitta `gradeColor` xaritasidan |
| **Oldindan ta'sir ko'rsatish** | Admin tugmasi yonida "39 → 33" — harakat natijasi bosishdan oldin ko'rinadi |
| **Bonus nishonlari** | "+1 ball", "+2 ball" — qiyshiq qizil pill (`.tip__badge`) — gamifikatsiya |
| **Qora tugma + qizil soya** | `btn--ink` va tab-bar: soya rangi teskari — premium urg'u |
| **Focus = rangli soya** | Outline o'rniga `box-shadow: 3px 3px 0 var(--alarm)` — tizimga mos |
| **Chizilgan eski qiymat** | Eski narx/sana ustidan qizil chiziq animatsiya bilan chiziladi (`scaleX 0 → 1`) |
| **Placeholder naqsh** | Rasm yo'q joyda diagonal chiziqli fon + rangli "tone" — bo'sh holat ham chiroyli |
| **Jonli indikator** | Pulsatsiyalanuvchi nuqta (qizil = jonli hodisa, yashil halqa = GPS, sariq = kutilmoqda) |
| **Demo baza** | localStorage + `useSyncExternalStore` + "Bazani tiklash" tugmasi — backendsiz to'liq demo |

---

## 7. Fayl tuzilmasi (shablon)

```
src/
├── index.css              # BUTUN dizayn tizimi: tokenlar → baza → komponentlar → sahifalar
├── App.tsx                # Nav + Ticker + AnimatePresence(Routes) + Footer
├── components/
│   ├── bits.tsx           # Reveal, Counter, Page, Grade, Barcode, Icon (inline SVG)
│   ├── cards.tsx          # Domen kartalari (ReportCard, PromoCard, TrustGauge)
│   ├── Layout.tsx         # Nav (layoutId pill, burger), Ticker, Footer
│   └── Hero<Object>.tsx   # Hero'dagi interaktiv metafora obyekti
├── lib/util.ts            # gradeOf, gradeColor, *Label xaritalari, fmtDate, money, timeAgo
├── api/
│   ├── types.ts           # Domen tiplari
│   ├── mock.ts            # Seed ma'lumot
│   └── db.ts              # Sof funksiyalar (test qilinadi) + reaktiv localStorage ombori
└── pages/*.tsx
```

Kutubxonalar: **faqat** React + React Router + Framer Motion (+ kerak bo'lsa Leaflet). Tailwind/UI kit yo'q —
bitta CSS fayl, BEM-ga yaqin nomlash (`.block__elem`, `.block--mod`), holatlar `aria-*` / `data-state` orqali.

---

## 8. Qilish / qilmaslik

✅ Qiling
- Har bir yangi element uchun avval "bu real hayotda qanday buyum?" deb so'rang.
- Chiziq qalinligini bir xil (`--bw`) saqlang; soya doim blur'siz.
- Kichik burilishlar (`rotate: -8deg … 8deg`) — "qo'lda qo'yilgan" hissi.
- Matn: qisqa, buyruq ohangida ("Suratga ol. Xabar ber.").
- Mono shriftni barcha raqam/sana/ID/meta uchun ishlating.
- `prefers-reduced-motion`, `aria-pressed`, `aria-current`, `aria-label` ni unutmang.

❌ Qilmang
- Sof oq (`#fff`) yoki sof qora (`#000`) fon.
- Blur'li soyalar, glassmorphism kartalar, gradient tugmalar.
- 4 tadan ortiq urg'u rangi.
- Ma'nosiz animatsiya (har bir harakat biror hodisani bildirsin).
- Ikonka kutubxonasi — inline SVG (stroke 2.2–2.4, round) yetarli.

---

## 9. Boshqa sohaga moslash (metafora jadvali)

| Soha | Fon / tekstura | Shtamp o'rniga | Chek o'rniga | Ticker | Baho tizimi |
|---|---|---|---|---|---|
| Restoran / ovqat yetkazish | Krem qog'oz | "PISHDI", "YETKAZILDI" | Ofitsiant cheki | Yangi buyurtmalar | Yulduz/A–D gigiyena |
| Ta'lim / imtihon | Daftar katakchasi | Qizil ruchka "5", "QAYTA" | Baholash varaqasi | Yangi natijalar | Ball 2–5 |
| Logistika / pochta | Karton tekstura | "YUBORILDI", "QABUL" | Yuk xati (nakladnaya) | Trek hodisalari | Kechikish darajasi |
| Moliya / to'lov | Kvitansiya qog'ozi | "TO'LANDI" | Bank cheki | Tranzaksiyalar | Kredit reytingi |
| Sog'liq / klinika | Oq-yashil karta | "QABUL QILINDI" | Retsept blanki | Navbat | Triaj ranglari |
| Davlat xizmati / ariza | Blank qog'oz | Gerbli muhr | Ariza ma'lumotnomasi | Ko'rib chiqilganlar | Holat bosqichlari |
| Tadbir / chipta | Bilet qog'ozi | "KIRDI" kompostr | Chipta (yirtiladigan) | Sotilgan joylar | Sektor ranglari |

Moslashda o'zgaradi: ranglar nomi va qiymati, metafora komponentlari, matnlar.
O'zgarmaydi: geometriya (`--bw`, soya, radius), 3 shrift roli, animatsiya retseptlari, sahifa ritmi.
