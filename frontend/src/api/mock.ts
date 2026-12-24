import type { Product, Promo, Report, Reservation, Store, Subscription } from './types';

// Fictional stores, demo only.
const DAY = 86_400_000;
const now = Date.now();
const daysAgo = (d: number, h = 0) => new Date(now - d * DAY - h * 3_600_000).toISOString();
const dateOnly = (d: number) => daysAgo(d).slice(0, 10);
const hoursAhead = (h: number) => new Date(now + h * 3_600_000).toISOString();
const daysAhead = (d: number) => new Date(now + d * DAY).toISOString();

export const stores: Store[] = [
  { id: 's1', name: 'Bodom Market', kind: 'supermarket', address: "Mustaqillik ko'chasi, 12", district: 'Markaz', lat: 39.7702, lng: 64.4268, trust: 92, trend: 3, reportsTotal: 4, reportsVerified: 1, openHours: '08:00–23:00' },
  { id: 's2', name: 'Oila Savdo', kind: 'minimarket', address: "Muhammad Iqbol ko'chasi, 25", district: 'Markaz', lat: 39.7661, lng: 64.4302, trust: 47, trend: -12, reportsTotal: 19, reportsVerified: 11, openHours: '24/7' },
  { id: 's3', name: 'Nur Supermarket', kind: 'supermarket', address: "Bahouddin Naqshband ko'chasi, 40", district: 'Markaz', lat: 39.7735, lng: 64.4189, trust: 78, trend: -2, reportsTotal: 8, reportsVerified: 3, openHours: '09:00–22:00' },
  { id: 's4', name: 'Tong Non', kind: 'bakery', address: "Ibn Sino ko'chasi, 8", district: 'Ibn Sino', lat: 39.7628, lng: 64.4215, trust: 88, trend: 5, reportsTotal: 2, reportsVerified: 0, openHours: '06:00–20:00' },
  { id: 's5', name: 'Baraka 24', kind: 'minimarket', address: "Alpomish ko'chasi, 17", district: 'Alpomish', lat: 39.7598, lng: 64.4342, trust: 61, trend: -6, reportsTotal: 12, reportsVerified: 6, openHours: '24/7' },
  { id: 's6', name: 'Ipak Mart', kind: 'supermarket', address: "Piridastgir ko'chasi, 3", district: 'Piridastgir', lat: 39.7790, lng: 64.4325, trust: 83, trend: 1, reportsTotal: 6, reportsVerified: 2, openHours: '08:00–23:00' },
  { id: 's7', name: 'Sarbon Mini', kind: 'minimarket', address: "Ko'hna shahar, Xo'ja Nurobobod, 11", district: "Ko'hna shahar", lat: 39.7748, lng: 64.4131, trust: 39, trend: -9, reportsTotal: 23, reportsVerified: 15, openHours: '07:00–00:00' },
  { id: 's8', name: "Navro'z Market", kind: 'supermarket', address: "G'ijduvon ko'chasi, 56", district: "G'ijduvon yo'li", lat: 39.7831, lng: 64.4247, trust: 74, trend: 4, reportsTotal: 7, reportsVerified: 3, openHours: '08:00–22:00' },
  { id: 's9', name: 'Shifo Dorixona', kind: 'pharmacy', address: "Mustaqillik ko'chasi, 2", district: 'Markaz', lat: 39.7681, lng: 64.4249, trust: 95, trend: 0, reportsTotal: 1, reportsVerified: 0, openHours: '24/7' },
  { id: 's10', name: "Olma Do'kon", kind: 'minimarket', address: "Qayum Murtazoyev ko'chasi, 9", district: 'Vokzal', lat: 39.7552, lng: 64.4268, trust: 56, trend: -3, reportsTotal: 10, reportsVerified: 5, openHours: '08:00–23:00' },
  { id: 's11', name: 'Doston Savdo', kind: 'minimarket', address: "Kogon yo'li, 21", district: "Kogon yo'li", lat: 39.7577, lng: 64.4412, trust: 70, trend: 2, reportsTotal: 6, reportsVerified: 2, openHours: '08:00–22:00' },
  { id: 's12', name: 'Yangi Bozor Mart', kind: 'supermarket', address: "Markaziy dehqon bozori yonida", district: 'Bozor', lat: 39.7808, lng: 64.4380, trust: 86, trend: 6, reportsTotal: 3, reportsVerified: 1, openHours: '09:00–23:00' },
];

const tones = ['#e8d6b9', '#cfe0d1', '#f0c9b8', '#d8d3ea', '#f3e2a1', '#c9dbe6'];

const r = (
  id: number, storeId: string, product: string, category: string,
  expiredDaysAgo: number, reportedDaysAgo: number, reportedHour: number,
  status: Report['status'], source: Report['source'], note: string, author: string,
): Report => ({
  id: `r${id}`, storeId, product, category,
  expiredOn: dateOnly(expiredDaysAgo + reportedDaysAgo),
  reportedAt: daysAgo(reportedDaysAgo, reportedHour),
  status, source, note, author, photoTone: tones[id % tones.length],
});

export const reports: Report[] = [
  r(1, 's7', 'Qatiq 1L', 'Sut mahsulotlari', 6, 0, 1, 'verified', 'telegram', "Tokchaning orqa qatorida 4 dona, qopqog'i shishgan.", 'Dilnoza K.'),
  r(2, 's2', 'Kolbasa "Doktorskaya" 500g', "Go'sht mahsulotlari", 11, 0, 3, 'pending', 'telegram', 'Narx yorlig\'i ustidan yangi sana yopishtirilgan.', 'Jasur T.'),
  r(3, 's5', 'Bolalar pyuresi (olma)', 'Bolalar ovqati', 21, 0, 5, 'verified', 'web', 'Bolalar bo\'limida, 3 ta banka.', 'Madina R.'),
  r(4, 's3', 'Tvorog 9%', 'Sut mahsulotlari', 2, 1, 2, 'verified', 'telegram', 'Kassirga aytdim, olib qo\'yishdi.', 'Sardor A.'),
  r(5, 's7', 'Mayonez 400g', 'Souslar', 34, 1, 7, 'verified', 'telegram', 'Aksiya polkasida turibdi.', 'Bekzod M.'),
  r(6, 's10', 'Yogurt (qulupnay)', 'Sut mahsulotlari', 4, 1, 9, 'pending', 'web', '', 'Nodira S.'),
  r(7, 's2', 'Shokoladli batonchik', 'Shirinliklar', 63, 2, 4, 'verified', 'telegram', 'Butun quti muddati o\'tgan.', 'Aziz N.'),
  r(8, 's8', 'Sharbat 1L (apelsin)', 'Ichimliklar', 9, 2, 6, 'rejected', 'web', 'Rasm aniq emas.', 'Kamola Y.'),
  r(9, 's1', 'Pishloq "Gollandskiy"', 'Sut mahsulotlari', 3, 3, 2, 'verified', 'telegram', 'Do\'kon tezda javob berdi va almashtirdi.', 'Ulug\'bek H.'),
  r(10, 's2', 'Tuxum (10 dona)', 'Tuxum', 8, 3, 8, 'verified', 'telegram', '', 'Shahzoda O.'),
  r(11, 's5', 'Smetana 20%', 'Sut mahsulotlari', 5, 4, 1, 'pending', 'telegram', 'Muzlatkich ishlamayapti shekilli.', 'Otabek E.'),
  r(12, 's11', 'Non (bug\'doy)', 'Non', 2, 5, 3, 'verified', 'web', 'Mog\'or bosgan.', 'Feruza L.'),
  r(13, 's7', 'Sosiska 1kg', "Go'sht mahsulotlari", 17, 6, 5, 'verified', 'telegram', 'Qadoq ichida suyuqlik bor.', 'Javohir B.'),
  r(14, 's6', 'Kefir 1%', 'Sut mahsulotlari', 1, 7, 4, 'rejected', 'telegram', 'Sana bugungi kun — hali o\'tmagan.', 'Laylo G.'),
  r(15, 's10', 'Konserva (baliq)', 'Konservalar', 120, 8, 2, 'verified', 'web', '', 'Islom Q.'),
];

export const promos: Promo[] = [
  { id: 'p1', storeId: 's1', product: 'Yogurt naturalniy 4×120g', oldPrice: 28000, newPrice: 14000, bestBefore: dateOnly(-2), endsAt: hoursAhead(9), qty: 24, tag: 'Muddati yaqin', marketPlus: true, billingSource: 'subscription' },
  { id: 'p2', storeId: 's4', product: 'Somsa non (kechki partiya)', oldPrice: 6000, newPrice: 3000, bestBefore: dateOnly(-1), endsAt: hoursAhead(3), qty: 40, tag: 'Bugun pishgan', marketPlus: true, billingSource: 'subscription' },
  { id: 'p3', storeId: 's12', product: 'Banan 1kg', oldPrice: 24000, newPrice: 15900, bestBefore: dateOnly(-3), endsAt: hoursAhead(20), qty: 35, tag: 'Mevalar', billingSource: 'standard' },
  { id: 'p4', storeId: 's6', product: 'Tovuq filesi 1kg', oldPrice: 52000, newPrice: 41500, bestBefore: dateOnly(-2), endsAt: hoursAhead(14), qty: 12, tag: 'Muddati yaqin', billingSource: 'standard' },
  { id: 'p5', storeId: 's9', product: 'Vitamin C 20 tab.', oldPrice: 45000, newPrice: 31500, bestBefore: dateOnly(-60), endsAt: hoursAhead(70), qty: 18, tag: 'Dorixona', billingSource: 'standard' },
  { id: 'p6', storeId: 's3', product: 'Tort "Medoviy" 1kg', oldPrice: 95000, newPrice: 47500, bestBefore: dateOnly(-1), endsAt: hoursAhead(6), qty: 5, tag: 'Shirinliklar', marketPlus: true, billingSource: 'pay_per_post' },
  { id: 'p7', storeId: 's8', product: 'Sut 3.2% 1L', oldPrice: 14000, newPrice: 10500, bestBefore: dateOnly(-3), endsAt: hoursAhead(30), qty: 60, tag: 'Muddati yaqin', billingSource: 'standard' },
];

export const subscriptions: Subscription[] = [
  { storeId: 's1', plan: 'monthly_pro', pricePaid: 149000, startedAt: daysAgo(12), endsAt: daysAhead(18), status: 'active' },
  { storeId: 's4', plan: 'monthly_pro', pricePaid: 149000, startedAt: daysAgo(5), endsAt: daysAhead(25), status: 'active' },
  { storeId: 's12', plan: 'monthly_pro', pricePaid: 149000, startedAt: daysAgo(20), endsAt: daysAhead(10), status: 'active' },
];

export const products: Product[] = [
  { id: 'prd1', storeId: 's1', name: 'Yogurt naturalniy 4×120g', category: 'Sut mahsulotlari', price: 28000, salePrice: 14000, saleEndsAt: hoursAhead(9), stockQty: 24, reservedQty: 2, unit: 'dona', tone: tones[0], marketPlus: true, billingSource: 'subscription', status: 'active', createdAt: daysAgo(2) },
  { id: 'prd2', storeId: 's1', name: 'Pishloq "Gollandskiy" 300g', category: 'Sut mahsulotlari', price: 42000, stockQty: 15, reservedQty: 1, unit: 'dona', tone: tones[4], billingSource: 'subscription', status: 'active', createdAt: daysAgo(3) },
  { id: 'prd3', storeId: 's1', name: 'Olma "Golden" saralangan', category: 'Meva-sabzavot', price: 18000, salePrice: 14000, saleEndsAt: hoursAhead(18), stockQty: 30, reservedQty: 0, unit: 'kg', tone: tones[1], billingSource: 'subscription', status: 'active', createdAt: daysAgo(1) },
  { id: 'prd4', storeId: 's1', name: 'Kungaboqar yog\'i 1L', category: 'Oziq-ovqat', price: 23000, stockQty: 20, reservedQty: 0, unit: 'litr', tone: tones[4], billingSource: 'subscription', status: 'active', createdAt: daysAgo(4) },
  { id: 'prd5', storeId: 's4', name: 'Issiq tandir non (kechki aksiya)', category: 'Non va pishiriq', price: 6000, salePrice: 3000, saleEndsAt: hoursAhead(4), stockQty: 40, reservedQty: 4, unit: 'dona', tone: tones[0], marketPlus: true, billingSource: 'subscription', status: 'active', createdAt: daysAgo(0, 2) },
  { id: 'prd6', storeId: 's4', name: 'Qatlama patir (sariyog\'li)', category: 'Non va pishiriq', price: 12000, stockQty: 18, reservedQty: 2, unit: 'dona', tone: tones[2], billingSource: 'subscription', status: 'active', createdAt: daysAgo(1) },
  { id: 'prd7', storeId: 's5', name: 'Sut "Musaffo" 3.2% 1L', category: 'Sut mahsulotlari', price: 15000, stockQty: 16, reservedQty: 2, unit: 'dona', tone: tones[5], billingSource: 'standard', status: 'active', createdAt: daysAgo(2) },
  { id: 'prd8', storeId: 's5', name: 'Tuxum (10 dona qadoqda)', category: 'Oziq-ovqat', price: 19000, stockQty: 22, reservedQty: 1, unit: 'dona', tone: tones[4], billingSource: 'standard', status: 'active', createdAt: daysAgo(1) },
  { id: 'prd9', storeId: 's5', name: 'Shokoladli pechenye 400g', category: 'Shirinliklar', price: 26000, salePrice: 13000, saleEndsAt: hoursAhead(8), stockQty: 10, reservedQty: 1, unit: 'dona', tone: tones[2], marketPlus: true, billingSource: 'pay_per_post', status: 'active', createdAt: daysAgo(0, 5) },
  { id: 'prd10', storeId: 's5', name: 'Mineral suv "Hydrolife" 1.5L', category: 'Ichimliklar', price: 6500, stockQty: 35, reservedQty: 0, unit: 'dona', tone: tones[5], billingSource: 'standard', status: 'active', createdAt: daysAgo(3) },
  { id: 'prd11', storeId: 's3', name: 'Tort "Medoviy" 1kg', category: 'Shirinliklar', price: 95000, salePrice: 47500, saleEndsAt: hoursAhead(6), stockQty: 6, reservedQty: 1, unit: 'dona', tone: tones[2], marketPlus: true, billingSource: 'pay_per_post', status: 'active', createdAt: daysAgo(0, 4) },
  { id: 'prd12', storeId: 's3', name: 'Qora choy "Tess" 100 pak.', category: 'Ichimliklar', price: 38000, stockQty: 14, reservedQty: 0, unit: 'dona', tone: tones[3], billingSource: 'standard', status: 'active', createdAt: daysAgo(4) },
  { id: 'prd13', storeId: 's6', name: 'Tovuq filesi (muzlatilmagan)', category: "Go'sht mahsulotlari", price: 54000, salePrice: 27000, saleEndsAt: hoursAhead(10), stockQty: 12, reservedQty: 0, unit: 'kg', tone: tones[2], marketPlus: true, billingSource: 'pay_per_post', status: 'active', createdAt: daysAgo(1) },
  { id: 'prd14', storeId: 's9', name: 'Vitamin C + Zn 20 tab.', category: 'Dorixona', price: 45000, salePrice: 31500, saleEndsAt: hoursAhead(48), stockQty: 18, reservedQty: 0, unit: 'dona', tone: tones[1], billingSource: 'standard', status: 'active', createdAt: daysAgo(5) },
  { id: 'prd15', storeId: 's12', name: 'Banan Ekvador', category: 'Meva-sabzavot', price: 24000, salePrice: 12000, saleEndsAt: hoursAhead(12), stockQty: 35, reservedQty: 0, unit: 'kg', tone: tones[4], marketPlus: true, billingSource: 'subscription', status: 'active', createdAt: daysAgo(0, 3) },
  { id: 'prd16', storeId: 's12', name: 'Guruch "Lazer" Xorazm', category: 'Oziq-ovqat', price: 32000, stockQty: 50, reservedQty: 0, unit: 'kg', tone: tones[0], billingSource: 'subscription', status: 'active', createdAt: daysAgo(2) },
];

export const reservations: Reservation[] = [
  {
    id: 'res1',
    code: '4829',
    storeId: 's5',
    customerName: 'Sardor Rahimov',
    customerPhone: '+998 90 345 12 89',
    note: 'Soat 17:00 da ishdan qaytayotib kiraman, paketda tayyor tursin.',
    pickupSlot: '17:00',
    pickupAt: hoursAhead(2),
    expiresAt: hoursAhead(2.75),
    items: [
      { productId: 'prd7', name: 'Sut "Musaffo" 3.2% 1L', qty: 2, unit: 'dona', unitPrice: 15000, originalPrice: 15000 },
      { productId: 'prd8', name: 'Tuxum (10 dona qadoqda)', qty: 1, unit: 'dona', unitPrice: 19000, originalPrice: 19000 },
      { productId: 'prd9', name: 'Shokoladli pechenye 400g', qty: 1, unit: 'dona', unitPrice: 13000, originalPrice: 26000 },
    ],
    totalAmount: 62000,
    savedAmount: 13000,
    paymentMethod: 'at_pickup',
    paymentStatus: 'unpaid',
    status: 'pending',
    createdAt: daysAgo(0, 1),
  },
  {
    id: 'res2',
    code: '7310',
    storeId: 's1',
    customerName: 'Nilufar Karimova',
    customerPhone: '+998 93 511 40 22',
    note: 'Navbatsiz kassa yonidan olaman.',
    pickupSlot: '16:30',
    pickupAt: hoursAhead(1),
    expiresAt: hoursAhead(1.75),
    items: [
      { productId: 'prd1', name: 'Yogurt naturalniy 4×120g', qty: 2, unit: 'dona', unitPrice: 14000, originalPrice: 28000 },
      { productId: 'prd2', name: 'Pishloq "Gollandskiy" 300g', qty: 1, unit: 'dona', unitPrice: 42000, originalPrice: 42000 },
    ],
    totalAmount: 70000,
    savedAmount: 28000,
    paymentMethod: 'online',
    paymentStatus: 'paid',
    status: 'ready',
    createdAt: daysAgo(0, 2),
  },
  {
    id: 'res3',
    code: '1954',
    storeId: 's4',
    customerName: 'Azamat J.',
    customerPhone: '+998 91 402 88 15',
    note: 'Issiqrog\'idan soling iltimos',
    pickupSlot: '15:00',
    pickupAt: hoursAhead(0.5),
    expiresAt: hoursAhead(1.25),
    items: [
      { productId: 'prd5', name: 'Issiq tandir non (kechki aksiya)', qty: 4, unit: 'dona', unitPrice: 3000, originalPrice: 6000 },
      { productId: 'prd6', name: 'Qatlama patir (sariyog\'li)', qty: 2, unit: 'dona', unitPrice: 12000, originalPrice: 12000 },
    ],
    totalAmount: 36000,
    savedAmount: 12000,
    paymentMethod: 'at_pickup',
    paymentStatus: 'unpaid',
    status: 'ready',
    createdAt: daysAgo(0, 1),
  },
];
