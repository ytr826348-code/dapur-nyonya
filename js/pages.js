/* Dapur Nyonya: payment, receipt, tracking, catering, about, contact and FAQ views. */
(function () {
  var DN = window.DN, R = DN.routes, E = DN.esc, CFG = window.DN_CONFIG;
  function app(html) { document.getElementById("app").innerHTML = html; }
  function head(crumb, title, text) {
    return '<div class="page-head"><div class="wrap"><div class="crumb">' + crumb + '</div><h1>' + E(title) + '</h1>' + (text ? '<p>' + E(text) + '</p>' : "") + '</div></div>';
  }
  var ORDER_STEPS = ["waiting", "confirmed", "cooking", "ready", "done"];

  function orderItemsHtml(o) {
    return o.items.map(function (l) {
      var opt = DN.optText(l.options);
      return '<tr><td>' + l.qty + '× ' + E(l.name) + (opt ? '<br><small class="muted">' + E(opt) + '</small>' : "") + (l.note ? '<br><small class="muted">Catatan: ' + E(l.note) + '</small>' : "") + '</td><td>' + E(DN.rp(l.lineTotal)) + '</td></tr>';
    }).join("");
  }
  function orderMessage(o) {
    var lines = ["Halo Dapur Nyonya, saya ingin mengonfirmasi pesanan " + o.no + ".", "Nama: " + o.customer.name,
      "Jenis: " + (o.type === "delivery" ? "Pesan antar" : "Ambil di tempat"),
      "Jadwal: " + DN.fmtDate(o.schedule.date) + " pukul " + o.schedule.time];
    o.items.forEach(function (l) { var opt = DN.optText(l.options); lines.push("- " + l.qty + "x " + l.name + (opt ? " (" + opt + ")" : "") + (l.note ? " catatan: " + l.note : "")); });
    lines.push("Total: " + DN.rp(o.total) + (o.shippingPending ? " + ongkir" : ""));
    lines.push("Pembayaran: " + (DN.data.settings.payments[o.pay] ? DN.data.settings.payments[o.pay].label : o.pay));
    lines.push("Kode lacak: " + o.code);
    return lines.join("\n");
  }
  DN.orderMessage = orderMessage;

  /* ---------- payment instructions ---------- */
  R.bayar = function (params) {
    var o = params.no ? DN.findOrder(params.no) : null;
    if (!o) return R.lacak({});
    var s = DN.data.settings, ps = o.payStatus;
    var amount = '<div class="pay-amount"><span>Total yang dibayar</span><strong class="tabnum">' + E(DN.rp(o.total)) + '</strong></div>';
    var body;
    if (o.pay === "transfer") {
      var b = s.bank || {};
      body = amount + (b.number
        ? '<div class="acc-card"><small>' + E(b.name || "Bank") + (b.holder ? " · a.n. " + E(b.holder) : "") + '</small><b class="tabnum">' + E(b.number) + '</b></div>'
        : '<div class="acc-card acc-empty"><b>Nomor rekening belum tersedia</b><small>Hubungi kami lewat WhatsApp untuk mendapatkan rekening tujuan sebelum transfer.</small></div>');
    } else if (o.pay === "qris") {
      body = amount + '<div class="qr-frame">' + (s.qrImage
        ? '<img src="' + E(s.qrImage) + '" alt="Kode QRIS Dapur Nyonya">'
        : '<div class="qr-empty"><b>Kode QRIS sedang disiapkan</b><small>Untuk sementara, pilih transfer atau hubungi kami lewat WhatsApp sebelum membayar.</small></div>') + '</div>';
    } else {
      body = amount + '<p class="muted" style="margin:0">' + E((s.payments[o.pay] || {}).detail || "") + '</p>';
    }
    var needsProof = o.pay === "transfer" || o.pay === "qris" || o.pay === "ewallet";
    var proofBox = !needsProof ? "" :
      '<div class="proof-box"><h3 style="font-size:1.08rem;margin:0">Bukti pembayaran</h3>' +
      (o.proof ? '<div class="proof-done"><img src="' + E(o.proof) + '" alt="Bukti pembayaran ' + E(o.no) + '"><div><b>Bukti sudah kami terima</b><small>Kasir akan memeriksa, lalu status pembayaran menjadi Lunas.</small></div></div>' : "") +
      '<label class="pbz"><input type="file" accept="image/*" id="proof"><span class="pbic" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg></span>' +
      '<span class="pbtxt"><b>' + (o.proof ? "Ganti bukti pembayaran" : "Unggah bukti pembayaran") + '</b><small id="pbst">Foto atau screenshot. Gambar otomatis dikecilkan.</small></span></label></div>';
    app(head('<a href="#beranda" data-go="beranda">Beranda</a> / Pembayaran', "Pesanan " + o.no, "Pesanan sudah dibuat. Selesaikan pembayaran, lalu kirim konfirmasi ke WhatsApp.") +
      '<div class="wrap cart-layout" style="padding-top:28px"><div style="display:grid;gap:18px">' +
      '<div class="pay-box">' + body + proofBox + '</div>' +
      '<div class="panel"><p class="muted" style="margin:0">Status pembayaran</p><p style="font-weight:700;margin:4px 0 14px">' + E(DN.PAY_LABEL[ps] || ps) + '</p>' +
      '<p class="muted" style="margin:0">Status pesanan</p><p style="font-weight:700;margin:4px 0 14px">' + E(DN.STATUS_LABEL[o.status] || o.status) + '</p>' +
      '<p class="muted" style="margin:0">Kode lacak</p><p class="tabnum" style="font:700 1.3rem var(--display);letter-spacing:.12em;margin:4px 0 0">' + E(o.code) + '</p></div>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
      '<a class="btn btn-wa" href="' + E(DN.waLink(orderMessage(o))) + '" target="_blank" rel="noopener">Kirim konfirmasi ke WhatsApp</a>' +
      '<button class="btn btn-ghost" data-go="struk" data-no="' + E(o.no) + '">Lihat struk</button>' +
      '<button class="btn btn-ghost" data-go="lacak" data-no="' + E(o.no) + '" data-code="' + E(o.code) + '">Lacak pesanan</button></div>' +
      '<p class="muted" style="font-size:.88rem">Tombol WhatsApp membuka chat baru dengan rincian pesanan. Pesanan tetap diproses setelah kasir menerimanya.</p>' +
      '</div>' +
      '<aside class="summary"><h2 style="font-size:1.25rem">Rincian</h2><table style="width:100%;border-collapse:collapse;font-size:.95rem"><tbody>' + orderItemsHtml(o) + '</tbody></table>' +
      '<dl><dt>Subtotal</dt><dd>' + E(DN.rp(o.subtotal)) + '</dd>' + (o.discount ? '<dt>Diskon</dt><dd>− ' + E(DN.rp(o.discount)) + '</dd>' : "") +
      '<dt>Ongkir</dt><dd>' + (o.type === "delivery" ? (o.shippingPending ? "Dikonfirmasi WA" : E(DN.rp(o.shipping))) : "Tidak ada") + '</dd>' +
      '<div class="total"><span>Total</span><span>' + E(DN.rp(o.total)) + '</span></div></dl></aside></div>');
    var proof = document.getElementById("proof");
    if (proof) proof.addEventListener("change", function () {
      var f = proof.files && proof.files[0];
      if (!f) return;
      var st = document.getElementById("pbst");
      if (st) st.textContent = "Mengecilkan dan menyimpan gambar…";
      DN.compressImage(f, 1200, 350000).then(function (url) {
        DN.attachProof(o.no, url);
        DN.toast("Bukti pembayaran tersimpan. Menunggu verifikasi kasir.");
        R.bayar({ no: o.no });
      }).catch(function (err) {
        var msg = (err && err.message) || "Bukti belum bisa disimpan.";
        if (st) st.textContent = msg;
        DN.toast(msg, "err");
      });
    });
  };

  /* ---------- receipt ---------- */
  function receiptText(o) {
    var rows = o.items.map(function (l) { return l.qty + "x " + l.name + " " + DN.rp(l.lineTotal); });
    return ["DAPUR NYONYA", "No. " + o.no, "Tanggal: " + DN.fmtDate(o.schedule.date) + " " + o.schedule.time, "Nama: " + o.customer.name, ""]
      .concat(rows, ["", "Subtotal: " + DN.rp(o.subtotal), "Diskon: " + DN.rp(o.discount), "Ongkir: " + (o.shippingPending ? "dikonfirmasi WA" : DN.rp(o.shipping)),
        "Total: " + DN.rp(o.total), "Pembayaran: " + (DN.PAY_LABEL[o.payStatus] || o.payStatus), "Kode lacak: " + o.code]).join("\n");
  }
  R.struk = function (params) {
    var o = params.no ? DN.findOrder(params.no) : null;
    if (!o) return R.lacak({});
    app(head('<a href="#lacak" data-go="lacak">Lacak pesanan</a> / Struk', "Struk digital", "Simpan struk ini atau bagikan rincian ke WhatsApp.") +
      '<div class="wrap" style="padding:28px 0 60px"><article class="receipt">' +
      '<div class="receipt-head"><div><p class="muted" style="margin:0">Nomor pesanan</p><div class="no tabnum">' + E(o.no) + '</div></div>' +
      '<div style="text-align:right"><p class="muted" style="margin:0">' + E(DN.fmtDate(o.schedule.date)) + ' · ' + E(o.schedule.time) + '</p><p style="margin:4px 0 0;font-weight:600">' + E(o.type === "delivery" ? "Pesan antar" : "Ambil di tempat") + '</p></div></div>' +
      '<p style="margin:0 0 14px"><strong>' + E(o.customer.name) + '</strong>' + (o.customer.address ? '<br><span class="muted">' + E(o.customer.address) + '</span>' : "") + '</p>' +
      '<table><thead><tr><th>Item</th><th>Jumlah</th></tr></thead><tbody>' + orderItemsHtml(o) + '</tbody><tfoot>' +
      '<tr class="sum"><td>Subtotal</td><td>' + E(DN.rp(o.subtotal)) + '</td></tr>' +
      '<tr class="sum"><td>Diskon' + (o.voucher ? " (" + E(o.voucher) + ")" : "") + '</td><td>' + (o.discount ? "− " + E(DN.rp(o.discount)) : "—") + '</td></tr>' +
      '<tr class="sum"><td>Ongkir</td><td>' + (o.type !== "delivery" ? "—" : o.shippingPending ? "Dikonfirmasi WA" : E(DN.rp(o.shipping))) + '</td></tr>' +
      '<tr class="grand"><td>Total</td><td>' + E(DN.rp(o.total)) + '</td></tr></tfoot></table>' +
      '<p style="margin:16px 0 0;font-size:.92rem">Pembayaran: <strong>' + E(DN.PAY_LABEL[o.payStatus] || o.payStatus) + '</strong><br>Status: <strong>' + E(DN.STATUS_LABEL[o.status] || o.status) + '</strong></p>' +
      '</article><div class="receipt" style="margin-top:18px;padding:18px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">' +
      '<button class="btn btn-primary" id="copy-receipt">Salin ringkasan</button>' +
      '<button class="btn btn-ghost" id="dl-receipt" data-dl' + DN.dlHidden() + '>Unduh struk (.txt)</button>' +
      '<a class="btn btn-wa" href="' + E(DN.waLink(orderMessage(o))) + '" target="_blank" rel="noopener">Kirim ke WhatsApp</a>' +
      '<button class="btn btn-ghost" data-go="lacak" data-no="' + E(o.no) + '" data-code="' + E(o.code) + '">Lacak pesanan</button>' +
      '<span id="copy-msg" class="muted" style="font-size:.88rem" aria-live="polite"></span></div></div>');
    var dlb = document.getElementById("dl-receipt");
    if (dlb) dlb.addEventListener("click", function () { DN.saveFile("struk-" + o.no + ".txt", receiptText(o)); });
    var btn = document.getElementById("copy-receipt");
    btn.addEventListener("click", function () {
      var txt = receiptText(o), msg = document.getElementById("copy-msg");
      if (!navigator.clipboard) { msg.textContent = "Salin tidak tersedia di tampilan ini. Pilih teks struk secara manual."; return; }
      navigator.clipboard.writeText(txt).then(function () { msg.textContent = "Ringkasan tersalin."; },
        function () { msg.textContent = "Salin tidak diizinkan di tampilan ini."; });
    });
  };

  /* ---------- tracking ---------- */
  R.lacak = function (params) {
    var o = params.no && params.code ? DN.findOrder(params.no, params.code) : null;
    var err = params.no && params.code && !o ? "Pesanan tidak ditemukan. Periksa nomor dan kode lacak." : "";
    var form = '<form id="track-form" class="panel form" novalidate style="max-width:560px"><p class="muted" style="margin:0">Masukkan nomor pesanan dan kode lacak yang tertera di struk. Pelacakan hanya membaca pesanan yang tersimpan di perangkat ini.</p>' +
      '<div class="form-grid"><div class="field"><label for="tr-no">Nomor pesanan</label><input id="tr-no" required placeholder="DN-20261216-001" value="' + E(params.no || "") + '"></div>' +
      '<div class="field"><label for="tr-code">Kode lacak</label><input id="tr-code" required maxlength="8" value="' + E(params.code || "") + '"></div></div>' +
      (err ? '<div class="form-error" role="alert">' + E(err) + '</div>' : "") +
      '<button class="btn btn-primary" type="submit">Lacak pesanan</button></form>';
    var body = "";
    if (o) {
      var idx = ORDER_STEPS.indexOf(o.status);
      var stops = ["waiting", "confirmed", "cooking", "ready", "done"];
      var tl = stops.map(function (s, i) {
        var state = o.status === s ? "current" : (idx >= 0 && i < idx) || o.status === "done" ? "done" : "";
        var entry = o.timeline.filter(function (t) { return t.status === s; }).slice(-1)[0];
        return '<li class="' + state + '"><strong>' + E(DN.STATUS_LABEL[s]) + '</strong><small>' + (entry ? E(DN.fmtStamp(entry.at)) : (state ? "Sedang berjalan" : "Belum")) + '</small></li>';
      }).join("");
      var off = o.status === "rejected" || o.status === "cancelled"
        ? '<div class="note-box" style="margin-bottom:14px">Pesanan ' + (o.status === "rejected" ? "ditolak" : "dibatalkan") + '. Hubungi kami lewat WhatsApp untuk informasi lebih lanjut.</div>' : "";
      body = '<section class="panel" style="margin-top:24px"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-bottom:18px"><div><p class="muted" style="margin:0">Pesanan</p><h2 style="font-size:1.3rem;margin:2px 0 0" class="tabnum">' + E(o.no) + '</h2></div>' +
        '<div style="text-align:right"><p class="muted" style="margin:0">Pembayaran</p><strong>' + E(DN.PAY_LABEL[o.payStatus] || o.payStatus) + '</strong></div></div>' + off +
        '<ol class="timeline" aria-label="Status pesanan">' + tl + '</ol>' +
        '<p class="muted" style="font-size:.9rem;margin:10px 0 0">Jadwal ' + E(DN.fmtDate(o.schedule.date)) + ' pukul ' + E(o.schedule.time) + ' · ' + E(o.type === "delivery" ? "Pesan antar" : "Ambil di tempat") + '</p>' +
        '<div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-go="struk" data-no="' + E(o.no) + '">Lihat struk</button></div></section>';
    }
    app(head('<a href="#beranda" data-go="beranda">Beranda</a> / Lacak pesanan', "Lacak pesanan", "Lihat status pesanan dari nomor pesanan dan kode lacak.") +
      '<div class="wrap" style="padding:28px 0 60px">' + form + body + '</div>');
    document.getElementById("track-form").addEventListener("submit", function (e) {
      e.preventDefault();
      DN.navigate("lacak", { no: document.getElementById("tr-no").value.trim(), code: document.getElementById("tr-code").value.trim() });
    });
  };

  /* ---------- catering ---------- */
  R.katering = function () {
    var today = DN.todayKey();
    app(head('<a href="#beranda" data-go="beranda">Beranda</a> / Katering', "Katering dan pesanan acara", "Untuk kantor, keluarga, arisan, ulang tahun, dan acara lain. Kami kirim penawaran setelah kapasitas dan area pengantaran dicek.") +
      '<div class="wrap cart-layout" style="padding-top:28px"><form id="cat-form" class="panel form" novalidate>' +
      '<div class="form-grid"><div class="field"><label for="c-name">Nama pemesan atau instansi</label><input id="c-name" required maxlength="80"></div>' +
      '<div class="field"><label for="c-phone">Nomor WhatsApp</label><input id="c-phone" type="tel" required inputmode="tel" placeholder="08xx-xxxx-xxxx"></div>' +
      '<div class="field"><label for="c-event">Jenis acara</label><select id="c-event"><option>Acara keluarga</option><option>Kantor</option><option>Arisan</option><option>Ulang tahun</option><option>Acara lain</option></select></div>' +
      '<div class="field"><label for="c-portions">Jumlah porsi</label><input id="c-portions" type="number" min="1" max="2000" required inputmode="numeric"></div>' +
      '<div class="field"><label for="c-date">Tanggal acara</label><input id="c-date" type="date" min="' + today + '" required></div>' +
      '<div class="field"><label for="c-time">Waktu acara</label><input id="c-time" type="time" required></div></div>' +
      '<div class="field"><label for="c-menu">Pilihan menu atau kebutuhan</label><textarea id="c-menu" rows="3" maxlength="400" placeholder="Contoh: 30 porsi paket bertiga, sebagian tanpa sambal"></textarea></div>' +
      '<div class="field"><label for="c-loc">Lokasi pengantaran</label><input id="c-loc" required maxlength="200"></div>' +
      '<div class="field"><label for="c-notes">Catatan tambahan</label><textarea id="c-notes" rows="2" maxlength="300"></textarea></div>' +
      '<div id="c-msg" class="form-error hidden" role="alert"></div>' +
      '<button class="btn btn-primary" type="submit">Kirim permintaan penawaran</button></form>' +
      '<aside class="summary"><h2 style="font-size:1.25rem">Setelah permintaan</h2><ol class="steps" style="grid-template-columns:1fr;gap:10px;margin:0;padding:0"><li style="padding:14px"><h3 style="font-size:1rem">Kami cek kapasitas</h3><p>Dapur dan area pengantaran dicek.</p></li><li style="padding:14px"><h3 style="font-size:1rem">Penawaran dikirim</h3><p>Harga dan ketentuan DP lewat WhatsApp.</p></li><li style="padding:14px"><h3 style="font-size:1rem">Pesanan dikonfirmasi</h3><p>Setelah penawaran disetujui.</p></li></ol>' +
      '<p class="muted" style="font-size:.9rem;margin:14px 0 0">Atau hubungi langsung: <a href="' + E(DN.waLink("Halo Dapur Nyonya, saya ingin minta penawaran katering.")) + '" target="_blank" rel="noopener">WhatsApp ' + E(CFG.waDisplay) + '</a></p></aside></div>');
    document.getElementById("cat-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = function (id) { return document.getElementById(id).value.trim(); };
      var msg = document.getElementById("c-msg"), err = "";
      if (v("c-name").length < 2) err = "Isi nama pemesan.";
      else if (v("c-phone").replace(/\D/g, "").length < 9) err = "Isi nomor WhatsApp yang aktif.";
      else if (!v("c-date") || v("c-date") < today) err = "Pilih tanggal acara yang belum lewat.";
      else if (!(Number(v("c-portions")) >= 1)) err = "Isi jumlah porsi.";
      else if (!v("c-loc")) err = "Isi lokasi pengantaran.";
      if (err) { msg.textContent = err; msg.classList.remove("hidden"); return; }
      DN.data.catering.unshift({ id: DN.uid(8), createdAt: new Date().toISOString(), status: "baru", name: v("c-name"), phone: v("c-phone"),
        eventType: v("c-event"), date: v("c-date"), time: v("c-time"), portions: Number(v("c-portions")), menu: v("c-menu"), location: v("c-loc"), notes: v("c-notes"), quote: null });
      DN.log("Permintaan katering", v("c-name") + " · " + v("c-portions") + " porsi"); DN.save();
      DN.toast("Permintaan katering terkirim");
      e.target.reset();
      msg.classList.add("hidden");
      document.getElementById("cat-form").insertAdjacentHTML("beforebegin", '<div class="form-ok" style="margin-bottom:16px" role="status">Permintaan tersimpan. Kirim juga ke WhatsApp agar tim kami cepat merespons.</div>');
    });
  };

  /* ---------- akun: masuk atau daftar dengan nomor WhatsApp, dan pesanan saya ---------- */
  function authPanel() {
    return '<div class="auth-wrap"><div class="panel auth-card">' +
      '<div class="seg auth-tabs" role="group" aria-label="Masuk atau daftar">' +
      '<button type="button" data-auth-tab="masuk" aria-pressed="true">Masuk</button>' +
      '<button type="button" data-auth-tab="daftar" aria-pressed="false">Daftar</button></div>' +
      '<form id="login-form" class="form" novalidate data-auth-pane="masuk">' +
      '<div class="field"><label for="lg-phone">Nomor WhatsApp</label><input id="lg-phone" type="tel" inputmode="tel" autocomplete="username" required placeholder="08xx-xxxx-xxxx"></div>' +
      '<div class="field"><label for="lg-pass">Kata sandi</label><input id="lg-pass" type="password" autocomplete="current-password" required></div>' +
      '<div id="lg-err" class="form-error hidden" role="alert"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">Masuk</button></form>' +
      '<form id="register-form" class="form hidden" novalidate data-auth-pane="daftar">' +
      '<div class="field"><label for="rg-name">Nama lengkap</label><input id="rg-name" required maxlength="60" autocomplete="name"></div>' +
      '<div class="field"><label for="rg-phone">Nomor WhatsApp aktif</label><input id="rg-phone" type="tel" inputmode="tel" autocomplete="tel" required placeholder="08xx-xxxx-xxxx"></div>' +
      '<div class="field"><label for="rg-pass">Buat kata sandi</label><input id="rg-pass" type="password" autocomplete="new-password" required><span class="hint">Minimal 6 karakter.</span></div>' +
      '<div id="rg-err" class="form-error hidden" role="alert"></div>' +
      '<button class="btn btn-primary btn-block" type="submit">Daftar dan lanjut</button></form>' +
      '</div></div>';
  }
  DN.bindAuth = function (next) {
    var tabs = document.querySelectorAll("[data-auth-tab]");
    tabs.forEach(function (b) {
      b.addEventListener("click", function () {
        tabs.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        document.querySelectorAll("[data-auth-pane]").forEach(function (f) {
          f.classList.toggle("hidden", f.getAttribute("data-auth-pane") !== b.getAttribute("data-auth-tab"));
        });
      });
    });
    /* Owner selalu dibawa ke panel. Pembeli kembali ke halaman yang tadi diminta, atau ke Akun saya. */
    function afterLogin(role) {
      DN.updateChrome();
      if (role === "owner") return DN.navigate("admin");
      DN.navigate(next && next !== "admin" ? next : "akun");
    }
    document.getElementById("login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("lg-err");
      var r = DN.login(document.getElementById("lg-phone").value, document.getElementById("lg-pass").value);
      if (!r.ok) { err.textContent = r.reason; err.classList.remove("hidden"); return; }
      DN.toast("Berhasil masuk");
      afterLogin(r.role);
    });
    document.getElementById("register-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("rg-err");
      var r = DN.register({ name: document.getElementById("rg-name").value, phone: document.getElementById("rg-phone").value, pass: document.getElementById("rg-pass").value });
      if (!r.ok) { err.textContent = r.reason; err.classList.remove("hidden"); return; }
      DN.toast("Akun dibuat. Selamat datang, " + r.user.name);
      afterLogin("buyer");
    });
  };
  R.akun = function (params) {
    params = params || {};
    if (DN.ownerSession()) { DN.current.name = "admin"; document.body.dataset.view = "admin"; return R.admin({}); }
    var me = DN.buyer();
    if (!me) {
      app(head('<a href="#beranda" data-go="beranda">Beranda</a> / Masuk', "Masuk atau daftar", "Memesan tidak wajib masuk. Akun dipakai untuk melihat riwayat pesananmu dan mengisi data pesanan otomatis.") +
        '<div class="wrap" style="padding:28px 0 60px">' + authPanel() + '</div>');
      return DN.bindAuth(params.next || "");
    }
    var mine = DN.data.orders.filter(function (o) { return o.accountId === me.id; });
    var list = mine.length ? '<div class="list">' + mine.map(function (o) {
      return '<div class="row"><span><strong class="tabnum">' + E(o.no) + '</strong><br><small class="muted">' + E(DN.fmtDate(o.schedule.date)) + ' · ' + E(o.schedule.time) + ' · ' + E(o.type === "delivery" ? "Pesan antar" : "Ambil di tempat") + '</small></span>' +
        '<span style="text-align:right">' + DN.statusPill(o.status) + '<br><strong class="tabnum" style="font-size:.92rem">' + E(DN.rp(o.total)) + '</strong></span>' +
        '<button class="btn btn-ghost btn-sm" data-go="lacak" data-no="' + E(o.no) + '" data-code="' + E(o.code) + '">Lacak</button></div>';
    }).join("") + '</div>' : '<div class="empty"><h3>Belum ada pesanan</h3><p>Pilih menu lalu buat pesanan. Pesananmu tampil di sini.</p><button class="btn btn-primary" data-go="menu">Lihat menu</button></div>';
    app(head('<a href="#beranda" data-go="beranda">Beranda</a> / Akun saya', "Halo, " + me.name, "Riwayat pesanan yang dibuat dari akun ini di perangkat ini.") +
      '<div class="wrap" style="padding:28px 0 60px"><section class="panel"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px"><h2 style="font-size:1.2rem;margin:0">Pesanan saya</h2><button class="btn btn-ghost btn-sm" data-go="menu">Pesan lagi</button></div>' + list + '</section>' +
      '<div class="actions" style="margin-top:18px"><button class="btn btn-ghost" id="logout-btn">Keluar</button></div></div>');
    document.getElementById("logout-btn").addEventListener("click", function () {
      DN.logout(); DN.ui.form = {};
      DN.toast("Kamu sudah keluar");
      DN.navigate("beranda");
    });
  };

  /* ---------- about, contact, faq ---------- */
  R.tentang = function () {
    app(head('<a href="#beranda" data-go="beranda">Beranda</a> / Tentang kami', "Tentang Dapur Nyonya", "Hidangan rumahan dengan penyajian yang rapi, rasa yang akrab, dan pemesanan yang mudah.") +
      '<div class="wrap section"><div class="split"><div><h2>Makanan bukan hanya soal rasa</h2>' +
      '<p>Dapur Nyonya hadir dengan semangat menghadirkan kehangatan hidangan rumahan melalui sajian yang dibuat dengan perhatian pada rasa, kualitas, dan kenyamanan pelanggan. Kami menyajikan ayam panggang dengan saus jamur khas, pilihan sambal, serta hidangan rumahan yang cocok dinikmati dalam berbagai momen.</p>' +
      '<p>Bagi kami, makanan bukan hanya tentang rasa, tetapi juga tentang suasana dan kebersamaan. Karena itu, setiap sajian Dapur Nyonya dirancang untuk menghadirkan pengalaman makan yang hangat dan berkesan.</p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px"><button class="btn btn-primary" data-go="menu">Lihat menu</button><button class="btn btn-ghost" data-go="katering">Katering</button></div></div>' +
      '<img src="images/chicken-katsu.jpg" alt="Chicken katsu dalam kotak dengan selada dan saus" loading="lazy" style="border-radius:22px;width:100%;box-shadow:var(--shadow)"></div></div>' +
      '<section class="section-tight wrap"><h2 style="font-size:1.5rem">Yang kami utamakan</h2><ul class="values"><li><strong>Rasa</strong><span>Bumbu dan sambal dibuat dengan perhatian pada cita rasa rumahan.</span></li><li><strong>Kualitas</strong><span>Setiap sajian disiapkan dan dikemas dengan rapi.</span></li><li><strong>Kenyamanan pelanggan</strong><span>Menu, harga, dan jadwal dibuat mudah dipahami sebelum pesanan dikonfirmasi.</span></li><li><strong>Kebersamaan</strong><span>Cocok untuk makan sendiri, berdua, atau bersama keluarga.</span></li></ul></section>');
  };

  R.kontak = function () {
    var s = DN.data.settings, st = DN.storeStatus();
    var hoursRows = [1, 2, 3, 4, 5, 6, 0].map(function (d) {
      var h = (s.hours || [])[d] || {};
      return '<tr><td>' + DN.DAY_NAMES[d] + '</td><td>' + (h.closed ? '<span class="muted">Libur</span>' : E(h.open + "–" + h.close) + ' WITA') + '</td></tr>';
    }).join("");
    app(head('<a href="#beranda" data-go="beranda">Beranda</a> / Lokasi dan kontak', "Lokasi dan kontak", "Jam buka, cara menghubungi kami, dan layanan yang tersedia.") +
      '<div class="wrap cart-layout" style="padding:28px 0 60px"><div class="panel"><dl class="info-list">' +
      '<div><dt>Jam operasional</dt><dd><table class="hours-table"><tbody>' + hoursRows + '</tbody></table></dd></div>' +
      '<div><dt>Status sekarang</dt><dd><span class="status-pill status-' + st.key + '">' + E(st.label) + '</span></dd></div>' +
      '<div><dt>WhatsApp</dt><dd><a href="' + E(DN.waLink("Halo Dapur Nyonya, saya ingin bertanya.")) + '" target="_blank" rel="noopener">' + E(CFG.waDisplay) + '</a></dd></div>' +
      '<div><dt>Alamat</dt><dd>' + (s.address ? E(s.address) : '<span class="tbc">Akan diisi setelah alamat dikonfirmasi pemilik usaha.</span>') + '</dd></div>' +
      '<div><dt>Instagram</dt><dd>' + (s.instagram ? E(s.instagram) : '<span class="tbc">Belum tersedia.</span>') + '</dd></div>' +
      '<div><dt>Layanan</dt><dd>' + [s.services.pickup ? "Ambil di tempat" : null, s.services.delivery ? "Pesan antar" : null].filter(Boolean).join(" · ") + '</dd></div></dl></div>' +
      '<div class="map-ph" role="img" aria-label="Peta akan tersedia setelah alamat dikonfirmasi"><div><strong style="color:var(--deep)">Peta lokasi</strong><p style="margin:8px 0 0">Peta tampil setelah alamat resmi dikonfirmasi pemilik usaha.</p></div></div></div>');
  };

  R.faq = function () {
    var qa = [
      ["Jam berapa toko buka?", DN.hoursLine() + "."],
      ["Bagaimana cara memesan?", "Masuk atau daftar dulu, pilih menu, masukkan ke keranjang, pilih ambil di tempat atau pesan antar, pilih jadwal, lalu buat pesanan. Pesananmu bisa dilacak dari Akun saya. Kirim konfirmasi ke WhatsApp agar kasir mengonfirmasi."],
      ["Bisakah pesan untuk hari lain?", "Bisa. Pilih tanggal lain saat checkout. Pre-order mengikuti jam operasional dan kuota jadwal."],
      ["Bagaimana cara membayar?", "Transfer bank dan bayar di tempat tersedia saat ini. QRIS dan e-wallet aktif setelah merchant siap."],
      ["Berapa ongkir pengantaran?", "Ongkir dikonfirmasi lewat WhatsApp sebelum pesanan diproses. Total di checkout belum termasuk ongkir."],
      ["Bagaimana jika pesanan perlu dibatalkan atau direfund?", "Ketentuan pembatalan dan refund ditentukan pemilik usaha. Hubungi kami lewat WhatsApp."],
      ["Bagaimana memesan katering?", "Isi formulir katering dengan jumlah porsi, tanggal, dan lokasi. Tim kami mengirim penawaran setelah kapasitas dicek."]
    ];
    app(head('<a href="#beranda" data-go="beranda">Beranda</a> / FAQ', "Pertanyaan umum", "Jawaban singkat untuk hal yang sering ditanyakan.") +
      '<div class="wrap section"><div class="faq">' + qa.map(function (x, i) {
        return '<details' + (i === 0 ? " open" : "") + '><summary>' + E(x[0]) + '</summary><div>' + E(x[1]) + '</div></details>';
      }).join("") + '</div>' +
      '<p class="muted" style="margin-top:24px">Pertanyaan lain? <a href="' + E(DN.waLink("Halo Dapur Nyonya, saya punya pertanyaan.")) + '" target="_blank" rel="noopener">Tanya lewat WhatsApp</a>.</p></div>');
  };
})();
