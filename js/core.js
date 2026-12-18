/* Dapur Nyonya: core logic shared by the storefront and the admin panel.
   Data lives in this browser (localStorage). Shared, multi-device data needs a server. */
(function () {
  var CFG = window.DN_CONFIG;
  var DN = (window.DN = window.DN || {});

  /* ---------- helpers ---------- */
  DN.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  DN.rp = function (n) {
    if (n == null) return "Harga belum dikonfirmasi";
    return "Rp " + Math.round(Number(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  };
  DN.uid = function (len) {
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", out = "", i;
    var buf = new Uint32Array(len || 6);
    try { crypto.getRandomValues(buf); } catch (e) { for (i = 0; i < buf.length; i++) buf[i] = Math.random() * 4294967295; }
    for (i = 0; i < buf.length; i++) out += chars[buf[i] % chars.length];
    return out;
  };
  DN.clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  /* ---------- password hashing: pure JS SHA-256, jalan juga dari file:// (crypto.subtle tidak selalu ada) ---------- */
  function sha256Hex(str) {
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bytes = [], s = unescape(encodeURIComponent(str)), i, off;
    for (i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 0x100000000), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    var W = new Array(64);
    for (off = 0; off < bytes.length; off += 64) {
      for (i = 0; i < 16; i++) W[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
      for (i = 16; i < 64; i++) {
        var x = W[i - 15], y = W[i - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + W[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = "";
    for (i = 0; i < 8; i++) out += ("00000000" + (H[i] >>> 0).toString(16)).slice(-8);
    return out;
  }
  /* 5000 putaran: memperlambat tebakan offline. Bukan pengganti server, lihat catatan di data.js. */
  DN.hashPass = function (pass, salt) {
    var x = String(salt) + ":" + String(pass), i;
    for (i = 0; i < 5000; i++) x = sha256Hex(x);
    return x;
  };
  DN.normPhone = function (p) {
    var d = String(p || "").replace(/\D/g, "");
    if (d.indexOf("0") === 0) d = "62" + d.slice(1);
    return d;
  };

  /* ---------- time (store timezone) ---------- */
  var fmtParts = null;
  DN.nowParts = function () {
    try {
      fmtParts = fmtParts || new Intl.DateTimeFormat("en-CA", {
        timeZone: CFG.timezone, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
      });
      var p = {};
      fmtParts.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      return { date: p.year + "-" + p.month + "-" + p.day, hm: p.hour + ":" + p.minute,
               min: Number(p.hour) * 60 + Number(p.minute) };
    } catch (e) {
      var d = new Date();
      var pad = function (n) { return String(n).padStart(2, "0"); };
      return { date: d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()),
               hm: pad(d.getHours()) + ":" + pad(d.getMinutes()), min: d.getHours() * 60 + d.getMinutes() };
    }
  };
  DN.todayKey = function () { return DN.nowParts().date; };
  DN.addDays = function (key, n) {
    var d = new Date(key + "T12:00:00"); d.setDate(d.getDate() + n);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  DN.toMin = function (hm) { var p = hm.split(":"); return Number(p[0]) * 60 + Number(p[1]); };
  DN.fmtDate = function (key) {
    try { return new Date(key + "T12:00:00").toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" }); }
    catch (e) { return key; }
  };
  DN.fmtStamp = function (iso) {
    try { return new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: CFG.timezone }); }
    catch (e) { return iso; }
  };

  /* ---------- storage ---------- */
  var mem = null;
  function seed() {
    return {
      seeded: false,
      settings: DN.clone(window.DN_SETTINGS_DEFAULT),
      products: DN.clone(window.DN_PRODUCTS),
      vouchers: DN.clone(window.DN_VOUCHERS_DEFAULT),
      orders: [], reviews: [], catering: [], logs: [], users: []
    };
  }
  function read() {
    var raw = null;
    try { raw = localStorage.getItem(CFG.storageKey); } catch (e) { raw = mem; }
    if (!raw && mem) raw = mem;
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  DN.load = function () {
    var d = read() || seed();
    var s = window.DN_SETTINGS_DEFAULT;
    var legacyPay = !(d.settings && d.settings.paymentsVersion === 2);
    var hadHours = !!(d.settings && Array.isArray(d.settings.hours) && d.settings.hours.length === 7);
    d.settings = Object.assign(DN.clone(s), d.settings || {});
    /* Data lama hanya punya satu jam buka dan tutup: pakai itu untuk semua hari. */
    if (!hadHours && d.settings.openTime && d.settings.closeTime) {
      d.settings.hours = [0, 1, 2, 3, 4, 5, 6].map(function () {
        return { open: d.settings.openTime, close: d.settings.closeTime, closed: false };
      });
    }
    delete d.settings.openTime; delete d.settings.closeTime;
    d.settings.payments = Object.assign(DN.clone(s.payments), d.settings.payments || {});
    if (legacyPay) d.settings.payments.qris = DN.clone(s.payments.qris);
    d.settings.paymentsVersion = 2;
    d.settings.services = Object.assign(DN.clone(s.services), d.settings.services || {});
    d.products = d.products || DN.clone(window.DN_PRODUCTS);
    d.vouchers = d.vouchers || DN.clone(window.DN_VOUCHERS_DEFAULT);
    ["orders", "reviews", "catering", "logs", "users"].forEach(function (k) { d[k] = d[k] || []; });
    DN.data = d;
    if (!d.seeded) { d.seeded = true; d.orders = d.orders.concat(makeDemo()); DN.save(); }
    if (!d.demoReviewsSeeded) { d.demoReviewsSeeded = true; d.reviews = d.reviews.concat(makeDemoReviews()); DN.save(); }
    return d;
  };
  DN.save = function () {
    var txt = JSON.stringify(DN.data);
    mem = txt;
    try { localStorage.setItem(CFG.storageKey, txt); } catch (e) { /* keep in memory only */ }
  };
  DN.log = function (action, detail) {
    DN.data.logs.unshift({ at: new Date().toISOString(), action: action, detail: detail || "" });
    DN.data.logs = DN.data.logs.slice(0, 300);
  };

  /* ---------- cart ---------- */
  DN.cart = (function () {
    var items = [];
    try { items = JSON.parse(localStorage.getItem(CFG.cartKey) || "[]"); } catch (e) { items = []; }
    function persist() { try { localStorage.setItem(CFG.cartKey, JSON.stringify(items)); } catch (e) {} }
    return {
      items: function () { return items; },
      add: function (productId, qty, options, note) {
        var sig = JSON.stringify([productId, options || {}, note || ""]);
        var hit = items.find(function (l) { return JSON.stringify([l.productId, l.options, l.note]) === sig; });
        if (hit) hit.qty += qty; else items.push({ productId: productId, qty: qty, options: options || {}, note: note || "" });
        persist();
      },
      setQty: function (i, qty) { if (items[i]) { items[i].qty = Math.max(1, Math.min(qty, 99)); persist(); } },
      remove: function (i) { items.splice(i, 1); persist(); },
      clear: function () { items.length = 0; persist(); },
      count: function () { return items.reduce(function (a, l) { return a + l.qty; }, 0); }
    };
  })();

  /* ---------- products, stock, prices ---------- */
  DN.product = function (id) { return DN.data.products.find(function (p) { return p.id === id; }); };
  DN.productBySlug = function (slug) { return DN.data.products.find(function (p) { return p.slug === slug; }); };
  DN.category = function (id) { return window.DN_CATEGORIES.find(function (c) { return c.id === id; }); };

  // Units already ordered today (on this device) that count against daily stock.
  DN.soldOn = function (productId, dayKey) {
    var n = 0;
    DN.data.orders.forEach(function (o) {
      if (o.dayKey !== dayKey || o.status === "rejected" || o.status === "cancelled") return;
      o.items.forEach(function (l) { if (l.productId === productId) n += l.qty; });
    });
    return n;
  };
  // null = not limited by the owner.
  DN.remaining = function (p) {
    if (p.dailyStock == null) return null;
    return Math.max(0, p.dailyStock - DN.soldOn(p.id, DN.todayKey()));
  };
  DN.productState = function (p) {
    if (!p.active) return { key: "hidden", label: "Nonaktif" };
    if (p.price == null) return { key: "unpriced", label: "Harga belum dikonfirmasi" };
    if (!p.available) return { key: "out", label: "Habis" };
    var r = DN.remaining(p);
    if (r === 0) return { key: "out", label: "Habis hari ini" };
    if (r != null && r <= 5) return { key: "low", label: "Stok terbatas" };
    if (p.stockNote) return { key: "low", label: "Stok terbatas" };
    return { key: "ok", label: "Tersedia" };
  };

  /* ---------- store status ---------- */
  DN.storeStatus = function () {
    var s = DN.data.settings, now = DN.nowParts(), h = DN.hoursOn(now.date);
    var open = DN.toMin(h.open), close = DN.toMin(h.close);
    if (s.manualClosed) return { key: "closed", label: "Sedang tutup", note: "Pre-order tetap bisa untuk hari berikutnya." };
    if (h.closed) return { key: "closed", label: "Libur hari ini", note: "Pre-order tetap bisa untuk hari buka berikutnya." };
    if (now.min >= open && now.min < close) return { key: "open", label: "Sedang buka", note: "Tutup pukul " + h.close + " WITA." };
    return { key: "preorder", label: "Menerima pre-order", note: "Buka lagi pukul " + h.open + ". Pilih jadwal untuk pre-order." };
  };

  /* ---------- jam buka per hari ---------- */
  DN.DAY_NAMES = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  DN.dayOf = function (dayKey) { return new Date(dayKey + "T12:00:00").getDay(); };
  DN.hoursOn = function (dayKey) {
    var h = (DN.data.settings.hours || [])[DN.dayOf(dayKey)] || {};
    return { open: h.open || "10:00", close: h.close || "15:00", closed: !!h.closed };
  };
  /* Satu kalimat untuk footer dan beranda. Tampil "setiap hari" hanya jika semua hari sama. */
  DN.hoursLine = function () {
    var hs = DN.data.settings.hours || [], first = hs[0];
    if (!first) return "Lihat jadwal di halaman Kontak";
    var same = hs.every(function (h) { return h && !h.closed && h.open === first.open && h.close === first.close; });
    return same ? "Setiap hari, " + first.open + "–" + first.close + " WITA" : "Berbeda tiap hari, lihat jadwal di halaman Kontak";
  };

  /* ---------- schedule slots ---------- */
  DN.slotsFor = function (dayKey) {
    var s = DN.data.settings, now = DN.nowParts(), out = [], h = DN.hoursOn(dayKey);
    if (h.closed) return out;
    var t = DN.toMin(h.open), end = DN.toMin(h.close) - 30;
    var isToday = dayKey === now.date;
    for (; t <= end; t += 30) {
      var hm = String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
      var used = DN.data.orders.filter(function (o) {
        return o.schedule && o.schedule.date === dayKey && o.schedule.time === hm &&
               o.status !== "rejected" && o.status !== "cancelled";
      }).length;
      var past = isToday && t < now.min + 30;
      var full = s.slotQuota != null && used >= s.slotQuota;
      out.push({ time: hm, disabled: past || full, reason: past ? "Sudah lewat" : full ? "Penuh" : "" });
    }
    return out;
  };

  /* ---------- vouchers and totals ---------- */
  DN.checkVoucher = function (code, subtotal) {
    code = String(code || "").trim().toUpperCase();
    if (!code) return { ok: false, reason: "Masukkan kode voucher." };
    var v = DN.data.vouchers.find(function (x) { return x.code.toUpperCase() === code; });
    if (!v) return { ok: false, reason: "Kode voucher tidak ditemukan." };
    if (!v.active) return { ok: false, reason: "Voucher ini sedang nonaktif." };
    var today = DN.todayKey();
    if (v.startAt && today < v.startAt) return { ok: false, reason: "Voucher belum berlaku." };
    if (v.endAt && today > v.endAt) return { ok: false, reason: "Voucher sudah berakhir." };
    if (v.quota != null && v.used >= v.quota) return { ok: false, reason: "Kuota voucher sudah habis." };
    if (v.minPurchase && subtotal < v.minPurchase) return { ok: false, reason: "Minimal belanja " + DN.rp(v.minPurchase) + " untuk voucher ini." };
    var discount = 0;
    if (v.type === "percent") discount = Math.floor(subtotal * v.value / 100);
    if (v.type === "fixed") discount = Math.min(v.value, subtotal);
    return { ok: true, voucher: v, discount: discount, reason: "" };
  };

  DN.totals = function (lines, type, voucherCode) {
    var subtotal = 0;
    lines.forEach(function (l) { subtotal += (l.price || 0) * l.qty; });
    var res = { subtotal: subtotal, discount: 0, voucher: null, voucherError: "", shipping: 0, shippingPending: false, total: subtotal };
    if (voucherCode) {
      var c = DN.checkVoucher(voucherCode, subtotal);
      if (c.ok) { res.voucher = c.voucher.code; res.discount = c.discount; }
      else res.voucherError = c.reason;
    }
    if (type === "delivery") {
      if (DN.data.settings.deliveryFee == null) res.shippingPending = true;
      else res.shipping = DN.data.settings.deliveryFee;
    }
    res.total = Math.max(0, subtotal - res.discount + res.shipping);
    return res;
  };

  DN.cartLines = function () {
    return DN.cart.items().map(function (l, i) {
      var p = DN.product(l.productId);
      return { index: i, productId: l.productId, product: p, name: p ? p.name : "Produk tidak tersedia",
               price: p ? p.price : null, qty: l.qty, options: l.options, note: l.note,
               lineTotal: p && p.price != null ? p.price * l.qty : null, ok: !!(p && p.active && p.price != null) };
    });
  };

  /* ---------- order creation (validation happens here, not in the UI) ---------- */
  var PAY_LABEL = {
    unpaid: "Belum dibayar", waiting_transfer: "Menunggu verifikasi transfer manual",
    waiting_gateway: "Menunggu konfirmasi gateway", paid: "Lunas", failed: "Gagal/kedaluwarsa",
    refund_processing: "Refund diproses", refunded: "Refund selesai"
  };
  var STATUS_LABEL = {
    waiting: "Menunggu konfirmasi", confirmed: "Dikonfirmasi", cooking: "Sedang disiapkan di dapur",
    ready: "Siap diambil / sedang diantar", done: "Selesai", rejected: "Ditolak", cancelled: "Dibatalkan"
  };
  DN.PAY_LABEL = PAY_LABEL; DN.STATUS_LABEL = STATUS_LABEL;

  DN.createOrder = function (f, linesIn) {
    var s = DN.data.settings, lines = linesIn || DN.cartLines(), today = DN.todayKey(), now = DN.nowParts();
    if (!lines.length) throw new Error("Keranjang masih kosong.");
    lines.forEach(function (l) {
      if (!l.ok) throw new Error(l.name + " belum bisa dipesan. Hapus dari keranjang.");
      var r = DN.remaining(l.product);
      if (r != null && r < l.qty) throw new Error("Stok " + l.name + " tinggal " + r + ". Kurangi jumlahnya.");
    });
    if (!f.name || f.name.trim().length < 2) throw new Error("Isi nama pemesan.");
    var phone = String(f.phone || "").replace(/[^0-9+]/g, "");
    if (phone.replace(/\D/g, "").length < 9) throw new Error("Isi nomor WhatsApp yang aktif.");
    if (f.type === "delivery") {
      if (!s.services.delivery) throw new Error("Pesan antar sedang tidak tersedia.");
      if (!f.address || f.address.trim().length < 5) throw new Error("Isi alamat lengkap untuk pengantaran.");
    } else if (!s.services.pickup) throw new Error("Ambil di tempat sedang tidak tersedia.");
    var totals = DN.totals(lines, f.type, f.voucher);
    if (f.voucher && totals.voucherError) throw new Error(totals.voucherError);
    if (f.type === "delivery" && s.minOrder && totals.subtotal < s.minOrder) throw new Error("Minimal pesan antar " + DN.rp(s.minOrder) + ".");
    if (!f.date) throw new Error("Pilih tanggal pengambilan.");
    if (!f.time) throw new Error("Pilih jam pengambilan.");
    if (f.date === today && s.manualClosed) throw new Error("Toko sedang tutup. Pilih tanggal lain untuk pre-order.");
    if (f.date < today) throw new Error("Tanggal sudah lewat.");
    if (DN.hoursOn(f.date).closed) throw new Error("Toko libur pada tanggal itu. Pilih tanggal lain.");
    var slot = DN.slotsFor(f.date).find(function (x) { return x.time === f.time; });
    if (!slot || slot.disabled) throw new Error("Jam " + f.time + " tidak tersedia. Pilih jam lain.");
    var pay = s.payments[f.pay];
    if (!pay || !pay.on) throw new Error("Metode pembayaran ini belum aktif.");
    if (f.pay === "cod" && f.type !== "delivery" && f.type !== "pickup") throw new Error("Pilih metode pengambilan.");

    /* Kode acak 4 karakter supaya nomor dari HP pembeli yang berbeda tidak bentrok. */
    var dayKey = today, no;
    do { no = "DN-" + dayKey.replace(/-/g, "") + "-" + DN.uid(4); } while (DN.data.orders.some(function (o) { return o.no === no; }));
    var iso = new Date().toISOString();
    var order = {
      no: no, code: DN.uid(6), createdAt: iso, dayKey: dayKey, demo: false, accountId: f.accountId || null,
      type: f.type, customer: { name: f.name.trim(), phone: phone, address: (f.address || "").trim(), addressNote: (f.addressNote || "").trim() },
      schedule: { date: f.date, time: f.time }, pay: f.pay, payStatus: f.pay === "cod" ? "unpaid" : "waiting_transfer",
      status: "waiting", items: lines.map(function (l) {
        return { productId: l.productId, name: l.name, price: l.price, qty: l.qty, options: l.options, note: l.note, lineTotal: l.lineTotal };
      }),
      subtotal: totals.subtotal, discount: totals.discount, voucher: totals.voucher, shipping: totals.shipping,
      shippingPending: totals.shippingPending, total: totals.total, note: (f.note || "").trim(), proof: null, proofAt: null,
      timeline: [{ at: iso, status: "waiting", note: "Pesanan dibuat dari website" }]
    };
    if (totals.voucher) { var v = DN.data.vouchers.find(function (x) { return x.code === totals.voucher; }); if (v) v.used++; }
    DN.data.orders.unshift(order);
    DN.log("Pesanan dibuat", order.no + " · " + DN.rp(order.total));
    DN.save();
    if (!linesIn) DN.cart.clear();
    return order;
  };

  DN.findOrder = function (no, code) {
    no = String(no || "").trim().toUpperCase(); code = String(code || "").trim().toUpperCase();
    return DN.data.orders.find(function (o) { return o.no === no && (!code || o.code === code); }) || null;
  };
  DN.setOrderStatus = function (no, status, note) {
    var o = DN.data.orders.find(function (x) { return x.no === no; });
    if (!o) return;
    o.status = status;
    o.timeline.push({ at: new Date().toISOString(), status: status, note: note || "" });
    DN.log("Status " + STATUS_LABEL[status], o.no);
    DN.save();
    if (DN.sheet) DN.sheet.pushStatus(no, status);
  };

  /* ---------- demo data (clearly labelled, removable in admin) ---------- */
  function makeDemo() {
    var priced = DN.data.products.filter(function (p) { return p.price != null; });
    var names = ["Rina", "Bayu", "Sari", "Dimas", "Lita", "Andi", "Maya", "Fajar", "Nita", "Reza"];
    var st = ["done", "done", "done", "ready", "cooking", "confirmed", "waiting", "done", "done", "rejected"];
    var times = ["10:30", "11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "11:00", "14:00", "12:30"];
    var today = DN.todayKey(), out = [];
    for (var i = 0; i < 10; i++) {
      var day = DN.addDays(today, -(i % 6));
      var a = priced[(i * 3) % priced.length], b = priced[(i * 5 + 1) % priced.length];
      var items = [
        { productId: a.id, name: a.name, price: a.price, qty: 1 + (i % 2), options: {}, note: "", lineTotal: a.price * (1 + (i % 2)) },
        { productId: b.id, name: b.name, price: b.price, qty: 1, options: {}, note: "", lineTotal: b.price }
      ];
      var sub = items.reduce(function (x, l) { return x + l.lineTotal; }, 0);
      var status = st[i];
      out.push({
        no: "DN-" + day.replace(/-/g, "") + "-D" + String(i + 1).padStart(2, "0"), code: "DEMO" + String(i + 1).padStart(2, "0"),
        createdAt: new Date(day + "T" + times[i] + ":00").toISOString(), dayKey: day, demo: true,
        type: i % 3 === 0 ? "delivery" : "pickup",
        customer: { name: names[i] + " (demo)", phone: "080000000" + String(i).padStart(2, "0"), address: i % 3 === 0 ? "Alamat contoh (demo)" : "", addressNote: "" },
        schedule: { date: day, time: times[i] }, pay: i % 2 ? "cod" : "transfer",
        payStatus: status === "done" ? "paid" : status === "rejected" ? "unpaid" : (i % 2 ? "unpaid" : "waiting_transfer"),
        status: status, items: items, subtotal: sub, discount: 0, voucher: null, shipping: 0, shippingPending: i % 3 === 0,
        total: sub, note: "", proof: null,
        timeline: [{ at: new Date(day + "T" + times[i] + ":00").toISOString(), status: status, note: "Data contoh (demo)" }]
      });
    }
    return out;
  }
  function makeDemoReviews() {
    var rows = [
      { productId: "geprek", rating: 5, name: "Rina (demo)", comment: "Ayam geprek-nya pedas pas dan nasinya masih hangat." },
      { productId: "paketan", rating: 4, name: "Yohanes (demo)", comment: "Porsi paketnya cukup untuk dua orang, rasanya seperti masakan rumah." },
      { productId: "pisang", rating: 5, name: "Sari (demo)", comment: "Pisang aroma-nya wangi dan tidak terlalu manis." }
    ];
    var now = new Date().toISOString();
    return rows.map(function (r, i) {
      return { id: DN.uid(8), productId: r.productId, orderNo: "DEMO-0" + (i + 1), name: r.name, rating: r.rating,
        comment: r.comment, createdAt: now, approved: true, demo: true };
    });
  }
  DN.removeDemo = function () {
    DN.data.orders = DN.data.orders.filter(function (o) { return !o.demo; });
    DN.data.reviews = DN.data.reviews.filter(function (r) { return !r.demo; });
    DN.data.vouchers.forEach(function (v) { if (v.demo) v.active = false; });
    DN.log("Data demo dihapus", "");
    DN.save();
  };

  /* ---------- nama toko ---------- */
  DN.brandName = function () { return String(DN.data.settings.storeName || CFG.brand).trim() || CFG.brand; };
  DN.brandMark = function (name) {
    return String(name).split(/\s+/).filter(Boolean).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase() || "DN";
  };

  /* ---------- akun: pembeli masuk dengan nama; owner masuk lewat form yang sama ----------
     Pemeriksaan ini hanya di browser. Data tersimpan per perangkat, jadi belum sinkron antarperangkat. */
  var kvMem = {};
  function kvGet(kind, key) { try { return window[kind].getItem(key); } catch (e) { return kvMem[kind + ":" + key] || null; } }
  function kvSet(kind, key, val) {
    try { if (val == null) window[kind].removeItem(key); else window[kind].setItem(key, val); } catch (e) { /* storage tidak tersedia */ }
    kvMem[kind + ":" + key] = val == null ? null : val;
  }
  var BAD_LOGIN = "Nomor WhatsApp atau kata sandi belum cocok.";
  function ownerCred() { return DN.data.settings.ownerCred || { salt: CFG.ownerSalt, hash: CFG.ownerHash }; }
  /* Nomor WhatsApp toko dipakai untuk masuk sebagai owner. Pembeli tidak bisa mendaftar dengan nomor ini. */
  DN.isOwnerPhone = function (phone) { return DN.normPhone(phone) === DN.normPhone(CFG.waNumber); };
  DN.ownerSession = function () { return kvGet("sessionStorage", CFG.ownerKey) === "1"; };
  DN.buyer = function () {
    var id = kvGet("localStorage", CFG.buyerKey);
    if (!id) return null;
    return DN.data.users.find(function (u) { return u.id === id; }) || null;
  };
  DN.login = function (phone, pass) {
    var ph = DN.normPhone(phone);
    pass = String(pass || "");
    if (ph.length < 9 || !pass) return { ok: false, reason: "Isi nomor WhatsApp dan kata sandi." };
    if (DN.isOwnerPhone(ph)) {
      var c = ownerCred();
      if (DN.hashPass(pass, c.salt) !== c.hash) return { ok: false, reason: BAD_LOGIN };
      kvSet("sessionStorage", CFG.ownerKey, "1");
      return { ok: true, role: "owner" };
    }
    var u = DN.data.users.find(function (x) { return x.phone === ph; });
    if (!u || DN.hashPass(pass, u.salt) !== u.hash) return { ok: false, reason: BAD_LOGIN };
    kvSet("localStorage", CFG.buyerKey, u.id);
    return { ok: true, role: "buyer", user: u };
  };
  DN.register = function (f) {
    var name = String(f.name || "").trim(), ph = DN.normPhone(f.phone), pass = String(f.pass || "");
    if (name.length < 2) return { ok: false, reason: "Isi nama lengkap." };
    if (ph.length < 10 || ph.length > 15) return { ok: false, reason: "Isi nomor WhatsApp yang aktif." };
    if (pass.length < 6) return { ok: false, reason: "Kata sandi minimal 6 karakter." };
    if (DN.isOwnerPhone(ph) || DN.data.users.some(function (x) { return x.phone === ph; })) {
      return { ok: false, reason: "Nomor ini sudah dipakai. Coba masuk, atau gunakan nomor lain." };
    }
    var salt = DN.uid(12).toLowerCase();
    var u = { id: "u-" + DN.uid(8).toLowerCase(), name: name, phone: ph, salt: salt, hash: DN.hashPass(pass, salt), createdAt: new Date().toISOString() };
    DN.data.users.push(u);
    kvSet("localStorage", CFG.buyerKey, u.id);
    DN.log("Akun pembeli baru", name);
    DN.save();
    return { ok: true, user: u };
  };
  DN.logout = function () {
    kvSet("sessionStorage", CFG.ownerKey, null);
    kvSet("localStorage", CFG.buyerKey, null);
  };
  DN.setOwnerPass = function (pass) {
    var salt = DN.uid(12).toLowerCase();
    DN.data.settings.ownerCred = { salt: salt, hash: DN.hashPass(pass, salt) };
    DN.log("Kata sandi owner diganti", "");
    DN.save();
  };

  /* ---------- toast, modal ---------- */
  /* Shrinks a picked image to a JPEG data URL so it fits in browser storage. */
  DN.compressImage = function (file, maxSide, maxBytes) {
    return new Promise(function (resolve, reject) {
      if (!file || file.type.indexOf("image/") !== 0) return reject(new Error("File harus berupa gambar (JPG atau PNG)."));
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error("Gambar tidak bisa dibaca.")); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("Gambar tidak bisa dibuka. Coba format JPG atau PNG.")); };
        img.onload = function () {
          var k = Math.min(1, maxSide / Math.max(img.width, img.height));
          var c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * k));
          c.height = Math.max(1, Math.round(img.height * k));
          var ctx = c.getContext("2d");
          if (!ctx) return reject(new Error("Browser ini belum bisa mengolah gambar."));
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          var q = 0.86, url = c.toDataURL("image/jpeg", q);
          while (url.length * 0.75 > maxBytes && q > 0.5) { q -= 0.08; url = c.toDataURL("image/jpeg", q); }
          if (url.length * 0.75 > maxBytes) return reject(new Error("Gambar masih terlalu besar. Coba foto yang lebih kecil."));
          resolve(url);
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  };

  /* Stores a transfer or QRIS proof on the order and leaves the status for manual verification. */
  DN.attachProof = function (no, dataUrl) {
    var o = DN.data.orders.find(function (x) { return x.no === no; });
    if (!o) return;
    var iso = new Date().toISOString();
    o.proof = dataUrl;
    o.proofAt = iso;
    if (o.payStatus === "unpaid" || o.payStatus === "waiting_gateway") o.payStatus = "waiting_transfer";
    o.timeline.push({ at: iso, status: o.status, note: "Bukti pembayaran diunggah" });
    DN.log("Bukti pembayaran", o.no);
    DN.save();
  };

  DN.toast = function (msg, kind) {
    var host = document.getElementById("toasts");
    if (!host) return;
    var el = document.createElement("div");
    el.className = "toast toast-" + (kind || "ok");
    el.setAttribute("role", "status");
    el.textContent = msg;
    host.appendChild(el);
    requestAnimationFrame(function () { el.classList.add("in"); });
    setTimeout(function () { el.classList.remove("in"); setTimeout(function () { el.remove(); }, 300); }, 2800);
  };
  var lastFocus = null;
  DN.openModal = function (title, bodyHtml, wide) {
    var m = document.getElementById("modal");
    lastFocus = document.activeElement;
    m.innerHTML = '<div class="modal-card' + (wide ? " wide" : "") + '" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
      '<div class="modal-head"><h2 id="modal-title">' + DN.esc(title) + '</h2>' +
      '<button class="icon-btn" data-close aria-label="Tutup">&times;</button></div>' +
      '<div class="modal-body">' + bodyHtml + '</div></div>';
    m.hidden = false;
    document.body.classList.add("no-scroll");
    var first = m.querySelector("input,select,textarea,button:not([data-close])");
    if (first) first.focus();
  };
  DN.closeModal = function () {
    var m = document.getElementById("modal");
    m.hidden = true; m.innerHTML = "";
    document.body.classList.remove("no-scroll");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  };

  /* ---------- router: plain hash names only, no paths or query strings ---------- */
  DN.routes = {};
  DN.current = { name: "beranda", params: {} };
  DN.navigate = function (name, params) {
    DN.current = { name: name, params: params || {} };
    try { if (location.hash.slice(1) !== name) history.replaceState(null, "", "#" + name); } catch (e) { /* hash not writable here */ }
    DN.render();
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  };
  DN.render = function () {
    var fn = DN.routes[DN.current.name] || DN.routes.beranda;
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-nav") === DN.current.name);
    });
    document.body.dataset.view = DN.current.name;
    fn(DN.current.params);
    DN.updateChrome();
    DN.reveal();
  };
  DN.updateChrome = function () {
    var n = DN.cart.count();
    if (DN._lastCount != null && n > DN._lastCount) document.querySelectorAll("[data-cart-open]").forEach(function (el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); });
    DN._lastCount = n;
    document.querySelectorAll("[data-cart-count]").forEach(function (el) { el.textContent = n; el.hidden = n === 0; });
    var st = DN.storeStatus();
    document.querySelectorAll("[data-store-status]").forEach(function (el) {
      el.className = "status-pill status-" + st.key;
      el.textContent = st.label;
    });
    var bar = document.getElementById("promo-bar");
    if (bar) {
      var txt = DN.data.settings.promoText || "";
      bar.hidden = !txt;
      bar.querySelector("span").textContent = txt;
    }
    var brand = DN.brandName();
    document.title = brand + " website";
    document.querySelectorAll("[data-brand]").forEach(function (el) { el.textContent = brand; });
    document.querySelectorAll("[data-brand-mark]").forEach(function (el) { el.textContent = DN.brandMark(brand); });
    document.querySelectorAll("[data-hours-line]").forEach(function (el) { el.textContent = DN.hoursLine(); });
    /* Link akun di header: tamu melihat "Masuk". Tidak ada tanda panel pemilik untuk pembeli. */
    var who = DN.ownerSession() ? "owner" : DN.buyer() ? "buyer" : "guest";
    var target = who === "owner" ? "admin" : "akun";
    var label = who === "owner" ? "Panel" : who === "buyer" ? "Akun saya" : "Masuk";
    document.querySelectorAll("[data-auth-link]").forEach(function (el) {
      el.textContent = label;
      el.setAttribute("data-go", target);
      el.setAttribute("data-nav", target);
      el.classList.toggle("active", target === DN.current.name);
    });
  };
  // Scroll reveal: elements start visible; the observer only adds a gentle lift when they enter.
  DN.reveal = function () {
    if (!("IntersectionObserver" in window)) return;
    document.documentElement.classList.add("anim");
    if (!DN._io) DN._io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); DN._io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    document.querySelectorAll("[data-reveal]:not(.in)").forEach(function (el) { DN._io.observe(el); });
  };

  DN.load();
})();
