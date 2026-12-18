/* Dapur Nyonya: configuration and seed data.
   Menu names, descriptions and prices come from the menu photos supplied by the owner.
   Items with price null are shown without a price and cannot be added to the cart. */

window.DN_CONFIG = {
  brand: "Dapur Nyonya",
  tagline: "Hangat Rasa Rumah, Mewah di Setiap Suapan.",
  waNumber: "6289698108863",          // nomor WhatsApp toko sekaligus nomor login owner
  waDisplay: "0896-9810-8863",
  sheetUrl: "https://script.google.com/macros/s/AKfycbzENwti4plC8AviiNe4UrOT0BJZ6P5y14dRf72yCQVk84RnvOwTjyFeIv6KK2q6hPfICw/exec",                       // URL Web App Google Apps Script (lihat sheet/Code.gs). Kosong = pesanan tidak dikirim ke Sheet
  timezone: "Asia/Makassar",          // set to the business location's timezone
  /* Owner masuk dengan nomor WhatsApp toko (waNumber di atas) dan kata sandi owner.
     Kata sandi asli tidak disimpan di sini, hanya hash-nya. Ganti lewat Pengaturan > Kata sandi owner.
     Ini tetap pemeriksaan di sisi browser: kerahasiaan sungguhan butuh server. */
  ownerSalt: "491b1a60975eb31937",
  ownerHash: "eaf8abea57ecad419972565e8ccd9b7df3a69877e1cd74490126314f0788485a",
  storageKey: "dn_data_v1",
  cartKey: "dn_cart_v1",
  ownerKey: "dn_owner_v1",            // sessionStorage: sesi owner, hilang saat tab ditutup
  buyerKey: "dn_buyer_v1"             // localStorage: akun pembeli yang sedang masuk di perangkat ini
};

/* Jam buka per hari. Indeks = hari (0 Minggu sampai 6 Sabtu), sama dengan Date.getDay(). */
var DN_HOURS_DEFAULT = [0, 1, 2, 3, 4, 5, 6].map(function () {
  return { open: "10:00", close: "15:00", closed: false };
});

window.DN_CATEGORIES = [
  { id: "paketan", name: "Paketan" },
  { id: "geprek", name: "Ayam Geprek" },
  { id: "katsu-crispy", name: "Katsu & Crispy" },
  { id: "wings", name: "Wings" },
  { id: "pisang", name: "Pisang Aroma" },
  { id: "minuman", name: "Minuman & Dessert" }
];

var SAMBAL_OPTION = {
  id: "sambal",
  name: "Pilihan sambal",
  required: false,
  choices: ["Sambal Sachet", "Mayonaise", "Sambal Geprek"],
  defaultChoice: "Sambal Sachet"
};

window.DN_PRODUCTS = [
  { id: "p-paket-berdua", slug: "paket-berdua", name: "Paket Berdua", cat: "paketan", price: 20000,
    desc: "Ayam goreng crispy untuk 4–5 potong, dalam kemasan styrofoam dengan sambal sachet.",
    img: "images/paket-berdua.jpg", portion: "4–5 potong", options: [SAMBAL_OPTION], featured: false, rec: false },
  { id: "p-paket-bertiga", slug: "paket-bertiga", name: "Paket Bertiga", cat: "paketan", price: 30000,
    desc: "Ayam goreng crispy untuk 6–8 potong, cocok untuk makan bertiga.",
    img: "images/paket-bertiga.jpg", portion: "6–8 potong", options: [SAMBAL_OPTION], featured: true, rec: false },
  { id: "p-paket-seru", slug: "paket-seru", name: "Paket Seru", cat: "paketan", price: 50000,
    desc: "Ayam goreng crispy untuk 10–13 potong dalam kotak kardus, dengan tiga sambal sachet.",
    img: "images/paket-seru.jpg", portion: "10–13 potong", options: [SAMBAL_OPTION], featured: false, rec: false },

  { id: "p-geprek-sedang", slug: "geprek-sedang", name: "Geprek Sedang", cat: "geprek", price: 15000,
    desc: "Ayam geprek dengan sambal, lalapan timun, tomat, dan selada.",
    img: "images/geprek-sedang.jpg", portion: "1 porsi", options: [], featured: false, rec: false },
  { id: "p-ayam-geprek", slug: "ayam-geprek", name: "Ayam Geprek", cat: "geprek", price: 20000,
    desc: "Ayam goreng yang digeprek dengan sambal, disajikan bersama lalapan.",
    img: "images/ayam-geprek.jpg", portion: "1 porsi", options: [], featured: false, rec: false },
  { id: "p-geprek-daging", slug: "geprek-daging-tanpa-tulang", name: "Geprek Daging Tanpa Tulang", cat: "geprek", price: 25000,
    desc: "Potongan daging ayam tanpa tulang, digeprek dengan sambal dan lalapan.",
    img: "images/geprek-daging.jpg", portion: "1 porsi", options: [], featured: true, rec: false },
  { id: "p-karage-geprek", slug: "karage-geprek-style", name: "Karage Geprek Style", cat: "geprek", price: 25000,
    desc: "Ayam karage renyah dengan sambal geprek dan lalapan segar.",
    img: "images/karage-geprek.jpg", portion: "1 porsi", options: [], featured: true, rec: true },
  { id: "p-ayam-geprek-rica", slug: "ayam-geprek-rica", name: "Ayam Geprek Rica", cat: "geprek", price: null,
    desc: "Ayam geprek dengan sambal rica yang pedas dan harum.",
    img: "images/ayam-geprek-rica.jpg", portion: "1 porsi", options: [], featured: false, rec: false },

  { id: "p-katsu", slug: "chicken-katsu", name: "Chicken Katsu", cat: "katsu-crispy", price: 25000,
    desc: "Chicken katsu tepung roti renyah, disajikan dengan selada dan saus.",
    img: "images/chicken-katsu.jpg", portion: "1 porsi", options: [], featured: true, rec: false },
  { id: "p-ayam-crispy", slug: "ayam-crispy", name: "Ayam Crispy", cat: "katsu-crispy", price: null,
    desc: "Potongan ayam goreng crispy, disajikan dalam kemasan styrofoam dengan sambal sachet.",
    img: "images/ayam-crispy.jpg", portion: "1 porsi", options: [], featured: false, rec: false },

  { id: "p-chicken-wings", slug: "chicken-wings", name: "Chicken Wings", cat: "wings", price: 25000,
    desc: "Sayap ayam goreng crispy, disajikan dengan sambal sachet.",
    img: "images/chicken-wings.jpg", portion: "1 porsi", options: [SAMBAL_OPTION], featured: false, rec: false },
  { id: "p-wings-party", slug: "wings-party-9pcs", name: "Wings Party (9 pcs)", cat: "wings", price: 50000,
    desc: "Sembilan potong sayap ayam goreng crispy dalam kotak. Stok terbatas setiap hari.",
    img: "images/wings-party.jpg", portion: "9 pcs", options: [SAMBAL_OPTION], featured: true, rec: false, stockNote: true },

  { id: "p-pisang-keju", slug: "pisang-aroma-keju", name: "Pisang Aroma Keju", cat: "pisang", price: null,
    desc: "Pisang aroma gulung dengan taburan keju.",
    img: "images/pisang-keju.jpg", portion: "1 porsi", options: [], featured: false, rec: false },
  { id: "p-pisang-coklat", slug: "pisang-aroma-coklat", name: "Pisang Aroma Coklat", cat: "pisang", price: null,
    desc: "Pisang aroma gulung dengan saus cokelat.",
    img: "images/pisang-coklat.jpg", portion: "1 porsi", options: [], featured: false, rec: false },
  { id: "p-pisang-milo", slug: "pisang-aroma-coklat-milo", name: "Pisang Aroma Coklat Milo", cat: "pisang", price: null,
    desc: "Pisang aroma gulung dengan taburan cokelat Milo.",
    img: "images/pisang-coklat-milo.jpg", portion: "1 porsi", options: [], featured: false, rec: false },

  { id: "p-es-campur", slug: "es-campur", name: "Es Campur", cat: "minuman", price: null,
    desc: "Es campur dengan potongan roti, jelly, dan sirup merah.",
    img: "images/es-campur.jpg", portion: "1 mangkuk", options: [], featured: false, rec: false }
];

/* Store settings. null means "not confirmed by the owner yet" and is shown as such. */
window.DN_SETTINGS_DEFAULT = {
  storeName: "Dapur Nyonya",
  address: "Jl. Boulevard Raya GPI, Kima Atas, Kec. Mapanget, Kota Manado, Sulawesi Utara 95259",  // dari Google Maps (Griya Paniki Indah), konfirmasi ke pemilik
  instagram: null,
  hours: DN_HOURS_DEFAULT,       // jam buka per hari, lihat DN_HOURS_DEFAULT
  manualClosed: false,           // temporary closure
  promoText: "",                 // empty = promo bar hidden
  services: { pickup: true, delivery: true },
  deliveryFee: null,             // null = fee confirmed by WhatsApp
  minOrder: null,                // null = no minimum set
  slotQuota: null,               // null = no limit per slot
  bank: { name: "", number: "", holder: "" },   // rekening transfer; kosong = belum ditampilkan ke pelanggan
  qrImage: null,                                       // gambar QRIS asli (data URL); null = belum dipasang
  paymentsVersion: 2,
  payments: {
    transfer: { on: true, label: "Transfer bank", detail: "Nomor rekening akan dikonfirmasi pemilik usaha." },
    qris: { on: true, label: "QRIS", detail: "Scan kode QRIS toko, bayar sesuai total, lalu unggah bukti pembayaran." },
    ewallet: { on: false, label: "E-wallet", detail: "E-wallet akan aktif setelah merchant siap." },
    cod: { on: true, label: "Bayar di tempat", detail: "Dibayar saat pesanan diterima atau diambil." }
  }
};

window.DN_VOUCHERS_DEFAULT = [
  { id: "v-demo10", code: "DEMO10", type: "percent", value: 10, minPurchase: 50000,
    startAt: null, endAt: null, quota: 100, used: 0, active: true, demo: true }
];

/* Every product needs these flags; fill defaults so the menu, cart and admin read them consistently. */
window.DN_PRODUCTS.forEach(function (p) {
  if (p.active === undefined) p.active = true;
  if (p.available === undefined) p.available = true;
  if (p.featured === undefined) p.featured = false;
  if (p.rec === undefined) p.rec = false;
  if (p.dailyStock === undefined) p.dailyStock = null;
  if (p.options === undefined) p.options = [];
});
