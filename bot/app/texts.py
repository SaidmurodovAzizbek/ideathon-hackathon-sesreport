BTN_MARKET = "🛍 Bozor · Bron qilish"
BTN_ORDERS = "🎟 Mening bronlarim"
BTN_SELLER = "🏪 Do'kon kabineti"
BTN_REPORT = "📸 Xabar berish"
BTN_WEBAPP = "🗺 Xarita va aksiyalar"
BTN_MY = "📋 Mening xabarlarim"
BTN_HELP = "ℹ️ Yordam"
BTN_CANCEL = "❌ Bekor qilish"
BTN_LOCATION = "📍 Lokatsiyani yuborish"

START = (
    "<b>SesReport + Click & Collect</b> — mahalliy do'konlar katalogi, oldindan bron qilish va sifat nazorati boti.\n\n"
    "🛍 <b>Bozor · Bron qilish</b> — do'konlardagi bor mahsulotlar va <b>50% aksiyalarni</b> ko'rib, "
    "borish vaqtingizga (masalan, 17:00) bron qiling va <b>4-xonali PIN-kod</b> bilan navbatsiz olib keting.\n"
    "🏪 <b>Do'kon kabineti</b> — mahsulot qo'shish, bronlarni «TAYYOR» qilish, Oylik Obuna va MarketPlus.\n"
    "📸 <b>{report}</b> — tokchadagi muddati o'tgan mahsulot haqida xabar berish."
)

HELP = (
    "<b>Asosiy bo'limlar:</b>\n"
    "• /market — Do'konlar katalogi, 50% aksiyalar va oldindan bron qilish (O'zi olib ketish)\n"
    "• /orders — Mening bronlarim va navbatsiz olish PIN-kodlari\n"
    "• /seller — Do'kon egasi kabineti (Mahsulot qo'shish, Obuna/Pay-per-post, bronlarni topshirish)\n"
    "• /report — Muddati o'tgan mahsulot haqida 2 ta surat bilan xabar berish\n"
    "• /my — Yuborgan shikoyatlarim holati\n"
    "• /cancel — Joriy jarayonni bekor qilish"
)

ASK_LOCATION = "📍 Lokatsiyangizni yuboring (pastdagi tugma) — yaqin do'konlarni topamiz."
ASK_STORE = "🏪 Qaysi do'kon? Yaqin do'konlar:"
ASK_NEW_STORE = (
    "➕ <b>Yangi do'kon</b>\nJoylashuv sifatida hozir yuborgan <b>jonli lokatsiyangiz</b> olinadi.\n"
    "Do'kon nomini yozing (masalan: <i>Hamid aka do'koni</i>):"
)
ASK_PHOTO_PRODUCT = (
    "📸 <b>1/3</b> — Mahsulotning o'zini <b>hozir jonli</b> suratga olib yuboring.\n"
    "<i>(Galereya, fayl/hujjat yoki uzatilgan rasm qabul qilinmaydi!)</i>"
)
ASK_PHOTO_DATE = (
    "📸 <b>2/3</b> — Endi <b>yaroqlilik muddati</b> yozilgan joyni yaqindan <b>jonli</b> suratga oling."
)
ASK_VIDEO = (
    "🎥 <b>3/3</b> — Endi <b>jonli dumaloq video (video xabar)</b> yozib yuboring.\n"
    "<i>Mikrofon tugmasini bir marta bosib kamera rejimiga o'ting va ushlab turib yozing. "
    "Galereyadan yuborilgan oddiy video qabul qilinmaydi!</i>"
)
NEED_LIVE_VIDEO = (
    "🚫 Galereyadan yoki fayl ko'rinishidagi video qabul qilinmaydi!\n"
    "Iltimos, faqat Telegram'ning <b>dumaloq jonli video (video xabar)</b> tugmasi orqali hozir yozib yuboring."
)
DUP_VIDEO = "⚠️ Bu video avval boshqa xabarda ishlatilgan. Iltimos, hozir yangi jonli video oling."
ASK_PRODUCT = "✍️ Mahsulot nomini yozing (masalan: <i>Qatiq 1L</i>)."
ASK_EXPIRY = (
    "📅 Qadoqdagi <b>yaroqlilik muddati</b> qaysi sana? (masalan: <i>09.12.2026</i>)\n"
    "Necha kun o'tgani yuborish vaqtiga qarab avtomatik hisoblanadi."
)
OVERDUE = "⏱ Bugun {today} — muddati <b>{days} kun</b> oldin tugagan."
NEED_PHOTO = "🚫 Fayl/hujjat yoki boshqa format qabul qilinmaydi. Iltimos, <b>kamera orqali hozir olingan rasm</b> yuboring."
DUP_PHOTO = "⚠️ Bu rasm avval boshqa xabarda ishlatilgan. Iltimos, yangi rasm oling."
CANCELLED = "Bekor qilindi."
SENT = (
    "✅ <b>Qabul qilindi!</b> Xabar #{id} moderatorga yuborildi.\n"
    "Natija haqida shu yerda xabar beramiz. Rahmat!"
)
VERIFIED = "✅ Xabaringiz #{id} (<b>{product}</b>, {store}) <b>tasdiqlandi</b>. Do'konning ishonch balli yangilandi. Rahmat!"
REJECTED = "❌ Xabaringiz #{id} rad etildi. Sabab: <i>{reason}</i>"
NO_REPORTS = "Siz hali xabar yubormagansiz."
STATUS = {"pending": "⏳ tekshiruvda", "verified": "✅ tasdiqlandi", "rejected": "❌ rad etildi"}
REASONS = ["Rasm aniq emas", "Sana hali o'tmagan", "Takroriy xabar", "Boshqa do'kon", "Soxta rasm"]
