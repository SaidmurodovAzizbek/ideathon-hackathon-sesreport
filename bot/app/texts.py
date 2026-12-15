BTN_REPORT = "📸 Xabar berish"
BTN_WEBAPP = "🗺 Xarita va aksiyalar"
BTN_MY = "📋 Mening xabarlarim"
BTN_HELP = "ℹ️ Yordam"
BTN_CANCEL = "❌ Bekor qilish"
BTN_LOCATION = "📍 Lokatsiyani yuborish"

START = (
    "<b>SesReport</b> — muddati o'tgan mahsulotlar haqida xabar berish boti.\n\n"
    "Do'konda yaroqlilik muddati o'tgan mahsulot ko'rdingizmi? "
    "<b>{report}</b> tugmasini bosing: lokatsiya → do'kon → 2 ta rasm → tasdiqlash.\n\n"
    "Har bir xabar moderator tomonidan tekshiriladi va do'konning ishonch darajasiga ta'sir qiladi."
)

HELP = (
    "<b>Qanday ishlaydi?</b>\n"
    "1. Lokatsiyangizni yuboring — bot yaqin do'konlarni ko'rsatadi\n"
    "2. Do'konni tanlang\n"
    "3. Mahsulot rasmini yuboring\n"
    "4. Yaroqlilik muddati yozilgan joy rasmini yuboring\n"
    "5. Mahsulot nomi va sanani yozing, tasdiqlang\n\n"
    "<b>Qoidalar:</b> bir do'kon haqida kuniga 1 ta, jami kuniga 5 tagacha xabar. "
    "Bir xil rasmni qayta yuborib bo'lmaydi. Yolg'on xabarlar uchun hisob bloklanadi.\n\n"
    "/cancel — joriy jarayonni bekor qilish"
)

ASK_LOCATION = "📍 Lokatsiyangizni yuboring (pastdagi tugma) — yaqin do'konlarni topamiz."
ASK_STORE = "🏪 Qaysi do'kon? Yaqin do'konlar:"
ASK_NEW_STORE = (
    "➕ <b>Yangi do'kon</b>\nJoylashuv sifatida hozir yuborgan <b>jonli lokatsiyangiz</b> olinadi.\n"
    "Do'kon nomini yozing (masalan: <i>Hamid aka do'koni</i>):"
)
ASK_PHOTO_PRODUCT = "📸 <b>1/2</b> — Mahsulotning o'zini suratga oling va yuboring."
ASK_PHOTO_DATE = "📸 <b>2/2</b> — Endi <b>yaroqlilik muddati</b> yozilgan joyni yaqindan suratga oling."
ASK_PRODUCT = "✍️ Mahsulot nomini yozing (masalan: <i>Qatiq 1L</i>)."
ASK_EXPIRY = (
    "📅 Qadoqdagi <b>yaroqlilik muddati</b> qaysi sana? (masalan: <i>09.12.2026</i>)\n"
    "Necha kun o'tgani yuborish vaqtiga qarab avtomatik hisoblanadi."
)
OVERDUE = "⏱ Bugun {today} — muddati <b>{days} kun</b> oldin tugagan."
NEED_PHOTO = "Iltimos, rasm yuboring (fayl emas, oddiy rasm sifatida)."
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
