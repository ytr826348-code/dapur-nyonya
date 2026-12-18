/* Dapur Nyonya storefront: home, menu, paket, product detail, cart and checkout. */
(function () {
  var DN = window.DN, R = DN.routes, E = DN.esc, CFG = window.DN_CONFIG;
  DN.ui = DN.ui || { voucher: "", menu: { q: "", cat: "all", avail: false, sort: "rec" }, form: {}, menuReady: false };

  function app(html) { document.getElementById("app").innerHTML = html; }
  DN.waLink = function (text) { return "https://wa.me/" + CFG.waNumber + "?text=" + encodeURIComponent(text); };
  function optText(opts) {
    var parts = []; for (var k in (opts || {})) if (opts[k]) parts.push(opts[k]);
    return parts.join(", ");
  }
  DN.optText = optText;
  /* Nomor di akun disimpan dengan kode 62. Di formulir ditampilkan lagi dengan awalan 0. */
  function localPhone(p) { return String(p || "").indexOf("62") === 0 ? "0" + String(p).slice(2) : String(p || ""); }
  function inCartQty(productId) {
    return DN.cart.items().reduce(function (a, l) { return l.productId === productId ? a + l.qty : a; }, 0);
  }

  /* ---------- product card ---------- */
  DN.cardHtml = function (p) {
    var st = DN.productState(p);
    var out = st.key === "out" || st.key === "hidden";
    var badges = "";
    if (p.rec) badges += '<span class="badge badge-gold">Rekomendasi</span>';
    if (st.key === "low") badges += '<span class="badge badge-amber">' + E(st.label) + '</span>';
    if (st.key === "out") badges += '<span class="badge badge-brick">' + E(st.label) + '</span>';
    var foot = p.price != null
      ? '<span class="price">' + E(DN.rp(p.price)) + '</span>' +
        '<button class="btn btn-primary btn-sm card-add" data-add="' + E(p.slug) + '"' + (out ? " disabled" : "") + '>' +
        (out ? "Habis" : p.options && p.options.length ? "Pilih" : "Tambah") + '</button>'
      : '<span class="price-tbc">Harga belum dikonfirmasi</span>' +
        '<a class="btn btn-ghost btn-sm" href="' + E(DN.waLink("Halo Dapur Nyonya, saya ingin tanya harga " + p.name + ".")) + '" target="_blank" rel="noopener">Tanya WA</a>';
    return '<article class="card' + (out ? " is-out" : "") + '" data-reveal>' +
      '<button class="card-img" data-open="' + E(p.slug) + '" aria-label="Lihat detail ' + E(p.name) + '">' +
      '<img src="' + E(p.img) + '" alt="' + E(p.name) + '" loading="lazy" decoding="async">' +
      (badges ? '<div class="badges">' + badges + '</div>' : "") + '</button>' +
      '<div class="card-body"><h3 class="card-title"><button class="link-btn" style="text-decoration:none;color:inherit;font:inherit;padding:0" data-open="' + E(p.slug) + '">' + E(p.name) + '</button></h3>' +
      '<p class="card-desc">' + E(p.desc) + '</p>' +
      '<div class="card-foot">' + foot + '</div></div></article>';
  };

  /* ---------- add to cart ---------- */
  function stockError(p, qty) {
    var r = DN.remaining(p);
    if (r != null && inCartQty(p.id) + qty > r) return "Stok " + p.name + " tinggal " + r + ". Kurangi jumlahnya.";
    return "";
  }
  function addLine(p, qty, opts, note) {
    if (!p || p.price == null || !p.active || !p.available) return DN.toast("Menu ini belum bisa dipesan.", "err");
    var err = stockError(p, qty);
    if (err) return DN.toast(err, "err");
    DN.cart.add(p.id, qty, opts, note);
    DN.toast(p.name + " ditambahkan ke keranjang");
    refreshCart();
    return true;
  }
  function addQuick(slug) {
    var p = DN.productBySlug(slug);
    if (!p) return;
    if (p.options && p.options.length) return DN.openProductModal(p.slug);
    var opts = {};
    addLine(p, 1, opts, "");
  }

  /* ---------- product detail (page and modal share one renderer) ---------- */
  function productBody(p, inModal) {
    var st = DN.productState(p), out = st.key === "out" || st.key === "hidden" || st.key === "unpriced";
    var opts = (p.options || []).map(function (g) {
      return '<div class="opt-group" role="radiogroup" aria-labelledby="og-' + p.id + '-' + g.id + '"><span class="label" id="og-' + p.id + '-' + g.id + '">' + E(g.name) + '</span>' +
        '<div class="choice-group">' + g.choices.map(function (c) {
          var checked = c === g.defaultChoice ? " checked" : "";
          return '<label class="choice"><input type="radio" name="opt-' + E(g.id) + '" value="' + E(c) + '" data-group="' + E(g.id) + '"' + checked + ' ' + (out ? "disabled" : "") + '><span>' + E(c) + '</span></label>';
        }).join("") + '</div></div>';
    }).join("");
    var r = DN.remaining(p);
    var stockLine = r != null ? '<p class="muted">Sisa hari ini: <strong class="tabnum">' + r + '</strong> porsi</p>' : "";
    var cta = p.price == null
      ? '<a class="btn btn-wa btn-block" href="' + E(DN.waLink("Halo Dapur Nyonya, saya ingin tanya harga " + p.name + ".")) + '" target="_blank" rel="noopener">Tanya harga lewat WhatsApp</a>'
      : '<div class="add-row"><div class="qty" role="group" aria-label="Jumlah"><button type="button" data-pqty="-1" aria-label="Kurangi">&minus;</button><output data-pqty-out aria-live="polite">1</output><button type="button" data-pqty="1" aria-label="Tambah">+</button></div>' +
        '<button type="button" class="btn btn-primary" data-pview-add ' + (out ? "disabled" : "") + '>' + (out ? "Tidak tersedia" : "Tambah ke keranjang") + '</button></div>';
    return '<div class="pd-photo"><img src="' + E(p.img) + '" alt="' + E(p.name) + '"></div>' +
      '<div class="pd-info" data-pview="' + E(p.id) + '">' +
      '<p class="muted" style="margin:0 0 4px">' + E(DN.category(p.cat).name) + ' · ' + E(p.portion || "") + '</p>' +
      '<p class="price-big">' + (p.price != null ? E(DN.rp(p.price)) : '<span class="price-tbc">Harga belum dikonfirmasi</span>') + '</p>' +
      '<p>' + E(p.desc) + '</p>' + stockLine +
      (p.stockNote ? '<p class="note-box">Stok terbatas setiap hari.</p>' : "") +
      opts +
      (p.price != null ? '<div class="opt-group"><label class="label" for="note-' + E(p.id) + '" style="display:block;font-weight:600;color:var(--deep);margin-bottom:8px">Catatan untuk dapur (opsional)</label>' +
        '<textarea id="note-' + E(p.id) + '" maxlength="140" rows="2" placeholder="Contoh: sambal dipisah"></textarea></div>' : "") +
      '<div data-pview-msg class="form-error hidden" role="alert" style="margin-top:12px"></div>' +
      cta + '</div>';
  }
  function openProduct(slug) {
    var p = DN.productBySlug(slug);
    if (!p) return DN.toast("Menu tidak ditemukan.", "err");
    if (DN.current.name === "produk" || DN.current.name === "menu") DN.navigate("produk", { slug: slug });
    else DN.navigate("produk", { slug: slug });
  }
  DN.openProductModal = function (slug) {
    var p = DN.productBySlug(slug);
    if (!p) return;
    DN.openModal(p.name, productBody(p, true), false);
  };
  function readForm(container) {
    var id = container.getAttribute("data-pview");
    var p = DN.product(id);
    var qty = Number(container.querySelector("[data-pqty-out]").textContent) || 1;
    var opts = {};
    (p.options || []).forEach(function (g) {
      var sel = container.querySelector('input[data-group="' + g.id + '"]:checked');
      opts[g.name] = sel ? sel.value : "";
    });
    var note = (container.querySelector("textarea") || { value: "" }).value.trim();
    return { p: p, qty: qty, opts: opts, note: note };
  }
  function addFromContainer(container) {
    var f = readForm(container), msg = container.querySelector("[data-pview-msg]");
    var err = stockError(f.p, f.qty);
    if (err) { msg.textContent = err; msg.classList.remove("hidden"); return; }
    msg.classList.add("hidden");
    var ok = addLine(f.p, f.qty, f.opts, f.note);
    if (ok && DN.current && document.getElementById("modal") && !document.getElementById("modal").hidden) DN.closeModal();
  }

  /* ---------- cart drawer and cart page ---------- */
  function cartLineHtml(l, compact) {
    var img = l.product ? '<img src="' + E(l.product.img) + '" alt="">' : "";
    var bad = !l.ok ? ' is-bad' : "";
    var warn = !l.ok ? '<p class="muted" style="color:var(--brick);margin:4px 0 0">Tidak bisa dipesan. Hapus item ini.</p>' : "";
    var o = optText(l.options);
    return '<div class="line' + bad + '">' + img +
      '<div><h3>' + E(l.name) + '</h3>' +
      (o ? '<div class="meta">' + E(o) + '</div>' : "") +
      (l.note ? '<div class="meta">Catatan: ' + E(l.note) + '</div>' : "") + warn +
      (l.ok ? '<div class="line-actions"><div class="qty"><button type="button" data-line="' + l.index + '" data-act="dec" aria-label="Kurangi">&minus;</button><output class="tabnum">' + l.qty + '</output><button type="button" data-line="' + l.index + '" data-act="inc" aria-label="Tambah">+</button></div>' +
        '<button type="button" class="link-btn" data-line="' + l.index + '" data-act="del">Hapus</button></div>'
        : '<div class="line-actions"><button type="button" class="link-btn" data-line="' + l.index + '" data-act="del">Hapus</button></div>') +
      '</div><div class="line-total tabnum">' + (l.lineTotal != null ? E(DN.rp(l.lineTotal)) : "—") + '</div></div>';
  }
  DN.renderDrawer = function () {
    var lines = DN.cartLines(), body = document.getElementById("drawer-body"), foot = document.getElementById("drawer-foot");
    if (!body) return;
    if (!lines.length) {
      body.innerHTML = '<div class="empty"><h3>Keranjang masih kosong</h3><p>Pilih menu favoritmu, lalu tambahkan ke keranjang.</p><button class="btn btn-primary" data-cart-close data-go="menu">Lihat menu</button></div>';
      foot.innerHTML = "";
      return;
    }
    body.innerHTML = lines.map(function (l) { return cartLineHtml(l, true); }).join("");
    var t = DN.totals(lines.filter(function (l) { return l.ok; }), "pickup", DN.ui.voucher);
    foot.innerHTML = '<div class="total-row"><span>Subtotal</span><span class="tabnum">' + E(DN.rp(t.subtotal)) + '</span></div>' +
      '<button class="btn btn-primary btn-block" data-cart-close data-go="checkout">Lanjut ke checkout</button>' +
      '<button class="btn btn-ghost btn-block" data-cart-close data-go="keranjang">Lihat keranjang lengkap</button>';
  };
  function openDrawer() {
    DN.renderDrawer();
    document.getElementById("drawer").classList.add("open");
    document.getElementById("drawer-backdrop").classList.add("open");
    document.body.classList.add("no-scroll");
    document.getElementById("drawer").setAttribute("aria-hidden", "false");
    setTimeout(function () { var b = document.querySelector("#drawer button"); if (b) b.focus(); }, 60);
  }
  function closeDrawer() {
    document.getElementById("drawer").classList.remove("open");
    document.getElementById("drawer-backdrop").classList.remove("open");
    document.getElementById("drawer").setAttribute("aria-hidden", "true");
    if (!document.getElementById("modal").hidden) return;
    document.body.classList.remove("no-scroll");
  }
  DN.closeDrawer = closeDrawer;
  function refreshCart() {
    DN.renderDrawer();
    DN.updateChrome();
    if (DN.current.name === "keranjang" || DN.current.name === "checkout") DN.render();
  }
  DN.refreshCart = refreshCart;
  DN.addQuick = addQuick;
  DN.addFromContainer = addFromContainer;
  DN.openDrawer = openDrawer;
  DN.updateMenuGrid = function () { updateMenuGrid(); };

  function cartPage() {
    var lines = DN.cartLines(), v = DN.ui.voucher;
    var t = DN.totals(lines.filter(function (l) { return l.ok; }), "pickup", v);
    var vmsg = "";
    if (v && t.voucher) vmsg = '<p class="form-ok">Voucher ' + E(t.voucher) + ' dipakai. Hemat ' + E(DN.rp(t.discount)) + '.</p>';
    if (v && t.voucherError) vmsg = '<p class="form-error">' + E(t.voucherError) + '</p>';
    var body = lines.length
      ? '<div style="display:grid;gap:12px">' + lines.map(function (l) { return cartLineHtml(l); }).join("") + '</div>'
      : '<div class="empty"><h3>Keranjangmu masih kosong</h3><p>Pilih menu dari halaman menu, lalu kembali ke sini untuk checkout.</p><button class="btn btn-primary" data-go="menu">Lihat menu</button></div>';
    var sum = lines.length ? '<aside class="summary" aria-label="Ringkasan pesanan">' +
      '<h2 style="font-size:1.3rem">Ringkasan</h2>' +
      '<div class="voucher-row"><label class="sr-only" for="voucher-in">Kode voucher</label><input id="voucher-in" value="' + E(v) + '" placeholder="Kode voucher" autocomplete="off" maxlength="20"><button class="btn btn-ghost btn-sm" data-voucher-apply>Pakai</button></div>' + vmsg +
      '<dl><dt>Subtotal</dt><dd>' + E(DN.rp(t.subtotal)) + '</dd>' +
      '<dt>Diskon</dt><dd>' + (t.discount ? "− " + E(DN.rp(t.discount)) : "—") + '</dd>' +
      '<dt>Ongkir</dt><dd>Dihitung di checkout</dd>' +
      '<div class="total"><span>Perkiraan total</span><span>' + E(DN.rp(t.total)) + '</span></div></dl>' +
      '<button class="btn btn-primary btn-block" data-go="checkout"' + (lines.some(function (l) { return !l.ok; }) ? " disabled" : "") + '>Lanjut ke checkout</button>' +
      (lines.some(function (l) { return !l.ok; }) ? '<p class="muted" style="font-size:.88rem;margin:10px 0 0">Hapus item yang belum bisa dipesan untuk melanjutkan.</p>' : "") +
      '</aside>' : "";
    app('<div class="page-head"><div class="wrap"><div class="crumb"><a href="#menu" data-go="menu">Menu</a> / Keranjang</div><h1>Keranjang</h1><p>Harga dan stok dicek ulang saat pesanan dibuat.</p></div></div>' +
      '<div class="wrap cart-layout"><div>' + body + '</div>' + sum + '</div>');
  }
  R.keranjang = cartPage;

  /* ---------- checkout ---------- */
  function checkoutPage() {
    var s = DN.data.settings, lines = DN.cartLines();
    if (!lines.length) { return app('<div class="wrap section"><div class="empty"><h2>Keranjang kosong</h2><p>Tambahkan menu sebelum checkout.</p><button class="btn btn-primary" data-go="menu">Lihat menu</button></div></div>'); }
    var f = DN.ui.form;
    var today = DN.todayKey();
    var type = f.type || (s.services.pickup ? "pickup" : "delivery");
    if (type === "delivery" && !s.services.delivery) type = "pickup";
    var me = DN.buyer();
    var dates = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return DN.addDays(today, i); }).filter(function (d) { return !DN.hoursOn(d).closed; });
    if (!dates.length) return app('<div class="wrap section"><div class="empty"><h2>Belum ada jadwal buka</h2><p>Minggu ini toko belum menerima pesanan lewat website. Hubungi kami lewat WhatsApp.</p></div></div>');
    /* Hari pertama yang masih punya jam tersedia, supaya pesan setelah jam tutup tidak langsung gagal. */
    var date = f.date && dates.indexOf(f.date) >= 0 ? f.date
      : (dates.find(function (d) { return DN.slotsFor(d).some(function (x) { return !x.disabled; }); }) || dates[0]);
    var slots = DN.slotsFor(date);
    var time = f.time && slots.some(function (x) { return x.time === f.time && !x.disabled; }) ? f.time : "";
    if (!time) { var first = slots.find(function (x) { return !x.disabled; }); time = first ? first.time : ""; }
    var pay = f.pay && s.payments[f.pay] && s.payments[f.pay].on ? f.pay : Object.keys(s.payments).filter(function (k) { return s.payments[k].on; })[0];
    var t = DN.totals(lines.filter(function (l) { return l.ok; }), type, DN.ui.voucher);
    var payOpts = Object.keys(s.payments).filter(function (k) { return s.payments[k].on; }).map(function (k) {
      return '<label class="choice"><input type="radio" name="pay" value="' + k + '"' + (k === pay ? " checked" : "") + '><span>' + E(s.payments[k].label) + '</span></label>';
    }).join("");
    var typeOpts = '<label class="choice"><input type="radio" name="type" value="pickup"' + (type === "pickup" ? " checked" : "") + (s.services.pickup ? "" : " disabled") + '><span>Ambil di tempat</span></label>' +
      '<label class="choice"><input type="radio" name="type" value="delivery"' + (type === "delivery" ? " checked" : "") + (s.services.delivery ? "" : " disabled") + '><span>Pesan antar</span></label>';
    app('<div class="page-head"><div class="wrap"><div class="crumb"><a href="#keranjang" data-go="keranjang">Keranjang</a> / Checkout</div><h1>Checkout</h1><p>' + (me ? 'Pesanan tersimpan di akun ' + E(me.name) + '. Pilih jadwal dan pembayaran.' : 'Kamu bisa memesan tanpa masuk. Isi data pemesan, lalu pilih jadwal dan pembayaran. <a href="#akun" data-go="akun" data-next="checkout">Masuk atau daftar</a> bila ingin pesanan tersimpan di Akun saya.') + '</p></div></div>' +
      '<div class="wrap cart-layout"><form id="checkout-form" class="panel form" novalidate>' +
      '<div class="form-grid">' +
      '<div class="field"><label for="ck-name">Nama pemesan</label><input id="ck-name" name="name" required autocomplete="name" value="' + E(f.name || (me ? me.name : "")) + '"></div>' +
      '<div class="field"><label for="ck-phone">Nomor WhatsApp aktif</label><input id="ck-phone" name="phone" type="tel" required autocomplete="tel" inputmode="tel" placeholder="08xx-xxxx-xxxx" value="' + E(f.phone || (me ? localPhone(me.phone) : "")) + '"></div>' +
      '</div>' +
      '<div class="field"><span class="label">Jenis pesanan</span><div class="choice-group">' + typeOpts + '</div></div>' +
      (type === "delivery" ? '<div class="field"><label for="ck-address">Alamat lengkap</label><textarea id="ck-address" name="address" rows="3" placeholder="Jalan, nomor, blok, kelurahan">' + E(f.address || "") + '</textarea>' +
        '<span class="hint">Ongkir dikonfirmasi lewat WhatsApp sebelum pesanan diproses.</span></div>' +
        '<div class="field"><label for="ck-addr-note">Patokan (opsional)</label><input id="ck-addr-note" name="addressNote" value="' + E(f.addressNote || "") + '" maxlength="120"></div>' : "") +
      '<div class="form-grid">' +
      '<div class="field"><label for="ck-date">Tanggal ' + (type === "delivery" ? "antar" : "ambil") + '</label><select id="ck-date" name="date">' +
        dates.map(function (d, i) { return '<option value="' + d + '"' + (d === date ? " selected" : "") + '>' + (d === today ? "Hari ini · " : "") + E(DN.fmtDate(d)) + '</option>'; }).join("") + '</select></div>' +
      '<div class="field"><label for="ck-time">Jam</label><select id="ck-time" name="time">' +
        slots.map(function (x) { return '<option value="' + x.time + '"' + (x.time === time ? " selected" : "") + (x.disabled ? " disabled" : "") + '>' + x.time + (x.disabled ? " (" + x.reason + ")" : "") + '</option>'; }).join("") +
      '</select><span class="hint">Jam tersedia mengikuti jadwal toko untuk hari itu.</span></div></div>' +
      '<div class="field"><span class="label">Metode pembayaran</span><div class="choice-group">' + (payOpts || '<p class="muted">Belum ada metode aktif.</p>') + '</div></div>' +
      '<div class="field"><label for="ck-note">Catatan untuk pesanan (opsional)</label><textarea id="ck-note" name="note" rows="2" maxlength="200">' + E(f.note || "") + '</textarea></div>' +
      '<div data-ck-error class="form-error hidden" role="alert"></div>' +
      '<button type="submit" class="btn btn-primary btn-block" id="ck-submit">Buat pesanan</button>' +
      '</form>' +
      '<aside class="summary" aria-label="Ringkasan checkout"><h2 style="font-size:1.3rem">Pesananmu</h2>' +
      '<div style="display:grid;gap:8px;margin-bottom:14px">' + lines.map(function (l) {
        return '<div style="display:flex;justify-content:space-between;gap:10px;font-size:.93rem"><span>' + l.qty + '× ' + E(l.name) + '</span><span class="tabnum">' + (l.lineTotal != null ? E(DN.rp(l.lineTotal)) : "—") + '</span></div>';
      }).join("") + '</div>' +
      '<dl><dt>Subtotal</dt><dd>' + E(DN.rp(t.subtotal)) + '</dd>' +
      '<dt>Diskon' + (t.voucher ? " (" + E(t.voucher) + ")" : "") + '</dt><dd>' + (t.discount ? "− " + E(DN.rp(t.discount)) : "—") + '</dd>' +
      '<dt>Ongkir</dt><dd>' + (type !== "delivery" ? "Tidak ada" : t.shippingPending ? "Dikonfirmasi WA" : E(DN.rp(t.shipping))) + '</dd>' +
      '<div class="total"><span>Total</span><span class="tabnum">' + E(DN.rp(t.total)) + '</span></div></dl>' +
      (t.voucherError ? '<p class="form-error" style="margin-top:12px">' + E(t.voucherError) + '</p>' : "") +
      '<p class="muted" style="font-size:.85rem;margin:12px 0 0">Pembayaran diverifikasi kasir. Status "Lunas" hanya setelah pembayaran dikonfirmasi.</p>' +
      '</aside></div>');
    bindCheckout();
  }
  function bindCheckout() {
    var form = document.getElementById("checkout-form");
    if (!form) return;
    function snapshot() {
      var fd = new FormData(form), o = {};
      fd.forEach(function (v, k) { o[k] = String(v); });
      o.type = o.type || DN.ui.form.type; o.pay = o.pay || DN.ui.form.pay;
      DN.ui.form = Object.assign({}, DN.ui.form, o);
    }
    form.addEventListener("change", function (e) {
      snapshot();
      if (e.target.name === "type" || e.target.name === "date") DN.render();
    });
    form.addEventListener("input", function () { snapshot(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      snapshot();
      var f = DN.ui.form, err = form.querySelector("[data-ck-error]");
      try {
        var order = DN.createOrder({
          name: f.name, phone: f.phone, type: f.type || "pickup", address: f.address, addressNote: f.addressNote,
          date: f.date || DN.todayKey(), time: f.time, pay: f.pay, note: f.note, voucher: DN.ui.voucher,
          accountId: (DN.buyer() || {}).id
        });
        DN.ui.form = {}; DN.ui.voucher = ""; DN.ui.lastOrderNo = order.no;
        DN.toast("Pesanan " + order.no + " dibuat");
        if (DN.sheet) DN.sheet.sendOrder(order).then(function (state) {
          if (state === "queued") DN.toast("Pesanan tersimpan di perangkat ini dan akan dikirim ke toko saat internet tersedia.");
          if (state === "failed") DN.toast("Pesanan belum tersampaikan ke toko. Hubungi kami lewat WhatsApp.", "err");
        });
        DN.navigate("bayar", { no: order.no });
      } catch (ex) {
        err.textContent = ex.message || "Pesanan belum bisa dibuat.";
        err.classList.remove("hidden");
        err.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }
  R.checkout = checkoutPage;

  /* ---------- menu ---------- */
  function menuGridHtml() {
    var m = DN.ui.menu;
    var list = DN.data.products.filter(function (p) {
      if (!p.active) return false;
      if (m.cat !== "all" && p.cat !== m.cat) return false;
      if (m.avail) { var s = DN.productState(p); if (s.key === "out" || s.key === "unpriced") return false; }
      if (m.q) { var q = m.q.toLowerCase(); if ((p.name + " " + p.desc).toLowerCase().indexOf(q) < 0) return false; }
      return true;
    });
    list.sort(function (a, b) {
      if (m.sort === "price-asc" || m.sort === "price-desc") {
        var pa = a.price == null ? Infinity : a.price, pb = b.price == null ? Infinity : b.price;
        return m.sort === "price-asc" ? pa - pb : (pb === Infinity ? -1 : 0) || pb - pa;
      }
      if (m.sort === "name") return a.name.localeCompare(b.name, "id");
      return (b.rec - a.rec) || (b.featured - a.featured) || a.name.localeCompare(b.name, "id");
    });
    return { list: list, html: list.map(DN.cardHtml).join("") };
  }
  function updateMenuGrid() {
    var grid = document.getElementById("menu-grid");
    if (!grid) return;
    var r = menuGridHtml();
    grid.innerHTML = r.html;
    document.getElementById("result-count").textContent = r.list.length + " menu ditemukan";
    document.getElementById("menu-empty").classList.toggle("hidden", r.list.length > 0);
    DN.reveal();
  }
  function menuPage() {
    var m = DN.ui.menu;
    var chips = '<button type="button" aria-pressed="' + (m.cat === "all") + '" data-cat="all">Semua</button>' +
      window.DN_CATEGORIES.map(function (c) { return '<button type="button" aria-pressed="' + (m.cat === c.id) + '" data-cat="' + c.id + '">' + E(c.name) + '</button>'; }).join("");
    app('<div class="page-head"><div class="wrap"><div class="crumb"><a href="#beranda" data-go="beranda">Beranda</a> / Menu</div><h1>Semua menu</h1><p>Cari menu, pilih kategori, lalu tambahkan ke keranjang. Harga yang belum dikonfirmasi tidak bisa dipesan lewat website.</p></div></div>' +
      '<section class="section-tight wrap">' +
      '<div class="toolbar"><div class="search"><label class="sr-only" for="menu-q">Cari menu</label><input id="menu-q" type="search" placeholder="Cari nama atau deskripsi menu" value="' + E(m.q) + '" autocomplete="off"></div>' +
      '<label class="sr-only" for="menu-sort">Urutkan</label><select id="menu-sort"><option value="rec"' + (m.sort === "rec" ? " selected" : "") + '>Rekomendasi</option><option value="price-asc"' + (m.sort === "price-asc" ? " selected" : "") + '>Harga terendah</option><option value="price-desc"' + (m.sort === "price-desc" ? " selected" : "") + '>Harga tertinggi</option><option value="name"' + (m.sort === "name" ? " selected" : "") + '>Nama A–Z</option></select>' +
      '<label class="toggle"><input type="checkbox" id="menu-avail"' + (m.avail ? " checked" : "") + '> Hanya yang tersedia</label></div>' +
      '<div class="chips" role="group" aria-label="Kategori">' + chips + '</div>' +
      '<p class="result-count" id="result-count" aria-live="polite"></p></section>' +
      '<section class="wrap" style="padding-bottom:40px"><div class="menu-grid" id="menu-grid"></div>' +
      '<div id="menu-empty" class="empty hidden" style="margin-top:12px"><h3>Menu tidak ditemukan</h3><p>Coba kata lain atau hapus filter kategori.</p><button class="btn btn-ghost" data-reset-menu>Reset filter</button></div></section>');
    var grid = document.getElementById("menu-grid");
    if (!DN.ui.menuReady) {
      grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
      setTimeout(function () { DN.ui.menuReady = true; updateMenuGrid(); }, 320);
    } else updateMenuGrid();
    document.getElementById("menu-q").addEventListener("input", function (e) { m.q = e.target.value.trim(); updateMenuGrid(); });
    document.getElementById("menu-sort").addEventListener("change", function (e) { m.sort = e.target.value; updateMenuGrid(); });
    document.getElementById("menu-avail").addEventListener("change", function (e) { m.avail = e.target.checked; updateMenuGrid(); });
  }
  R.menu = menuPage;

  /* ---------- product page ---------- */
  R.produk = function (params) {
    var p = params.slug ? DN.productBySlug(params.slug) : null;
    if (!p) return R.menu();
    var approved = DN.data.reviews.filter(function (r) { return r.productId === p.id && r.approved; });
    var reviews = approved.length ? '<div class="review-list">' + approved.map(function (r) {
      return '<article class="review"><div class="stars" aria-label="' + r.rating + ' dari 5 bintang">' + "★★★★★".slice(0, r.rating) + '</div><p style="margin:6px 0">' + E(r.comment) + '</p><small class="muted">' + E(r.name) + ' · ' + E(DN.fmtStamp(r.createdAt)) + '</small></article>';
    }).join("") + '</div>' : '<div class="empty"><h3>Belum ada ulasan</h3><p>Ulasan tampil setelah kami periksa. Hanya pelanggan dengan pesanan selesai yang bisa mengulas.</p></div>';
    app('<div class="wrap"><div class="crumb" style="padding-top:24px"><a href="#menu" data-go="menu">Menu</a> / ' + E(p.name) + '</div>' +
      '<div class="pd" data-reveal>' + productBody(p, false) + '</div>' +
      '<section style="padding-bottom:60px"><h2 style="font-size:1.5rem">Ulasan</h2>' + reviews + reviewFormHtml(p) + '</section></div>');
    bindReviewForm(p);
  };
  function reviewFormHtml(p) {
    return '<details class="faq" style="margin-top:22px"><summary>Tulis ulasan</summary><div style="padding:0 0 18px">' +
      '<form id="review-form" class="form" novalidate><p class="muted" style="margin:0">Masukkan nomor pesanan selesai dan kode lacak dari struk.</p>' +
      '<div class="form-grid"><div class="field"><label for="rv-no">Nomor pesanan</label><input id="rv-no" required placeholder="DN-20261216-001"></div>' +
      '<div class="field"><label for="rv-code">Kode lacak</label><input id="rv-code" required maxlength="8"></div>' +
      '<div class="field"><label for="rv-name">Nama tampilan</label><input id="rv-name" required maxlength="40"></div>' +
      '<div class="field"><span class="label">Bintang</span><select id="rv-rating"><option value="5">5 — Sangat enak</option><option value="4">4 — Enak</option><option value="3">3 — Cukup</option><option value="2">2 — Kurang</option><option value="1">1 — Tidak puas</option></select></div></div>' +
      '<div class="field"><label for="rv-comment">Ulasan</label><textarea id="rv-comment" rows="3" maxlength="400" required></textarea></div>' +
      '<div id="rv-msg" class="form-error hidden" role="alert"></div><button class="btn btn-primary" type="submit">Kirim ulasan</button></form></div></details>';
  }
  function bindReviewForm(p) {
    var form = document.getElementById("review-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = document.getElementById("rv-msg");
      var o = DN.findOrder(document.getElementById("rv-no").value, document.getElementById("rv-code").value);
      var fail = !o ? "Pesanan tidak ditemukan di perangkat ini." : o.status !== "done" ? "Ulasan hanya bisa untuk pesanan yang sudah selesai." :
        !o.items.some(function (l) { return l.productId === p.id; }) ? "Menu ini tidak ada di pesanan tersebut." : "";
      var name = document.getElementById("rv-name").value.trim(), comment = document.getElementById("rv-comment").value.trim();
      if (!fail && (!name || !comment)) fail = "Isi nama dan ulasan.";
      if (fail) { msg.textContent = fail; msg.classList.remove("hidden"); return; }
      DN.data.reviews.unshift({ id: DN.uid(8), productId: p.id, orderNo: o.no, name: name, rating: Number(document.getElementById("rv-rating").value), comment: comment, createdAt: new Date().toISOString(), approved: false });
      DN.log("Ulasan masuk", p.name); DN.save();
      DN.toast("Terima kasih. Ulasan akan tampil setelah kami periksa.");
      form.reset();
    });
  }

  /* ---------- paket ---------- */
  R.paket = function () {
    var items = DN.data.products.filter(function (p) { return p.active && (p.cat === "paketan" || p.id === "p-wings-party"); });
    app('<div class="page-head"><div class="wrap"><div class="crumb"><a href="#beranda" data-go="beranda">Beranda</a> / Paket</div><h1>Paket hemat dan paket seru</h1><p>Paketan ayam goreng crispy untuk berdua, bertiga, atau rame-rame. Pilih sambal sachet, mayonaise, atau sambal geprek.</p></div></div>' +
      '<section class="band section"><div class="wrap"><div class="paket-grid">' + items.map(function (p) {
        var st = DN.productState(p), out = st.key === "out";
        return '<article class="paket-card" data-reveal><button class="card-img" data-open="' + E(p.slug) + '" aria-label="Lihat detail ' + E(p.name) + '"><img src="' + E(p.img) + '" alt="' + E(p.name) + '" loading="lazy"></button>' +
          '<div class="card-body"><h3 class="card-title">' + E(p.name) + '</h3><p class="meta">' + E(p.portion) + ' · ' + E(p.desc) + '</p>' +
          '<div class="card-foot"><span class="price">' + E(DN.rp(p.price)) + '</span><button class="btn btn-primary btn-sm" data-add="' + E(p.slug) + '"' + (out ? " disabled" : "") + '>' + (out ? "Habis" : "Pilih") + '</button></div>' +
          (p.stockNote ? '<span class="badge badge-amber" style="align-self:flex-start">Stok terbatas setiap hari</span>' : "") + '</div></article>';
      }).join("") + '</div>' +
      '</div></section>' +
      '<section class="section"><div class="wrap"><div class="section-head"><h2>Bandingkan paket</h2><p>Porsi dan harga sesuai daftar menu toko.</p></div>' +
      '<div class="table-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Paket</th><th>Porsi</th><th class="num">Harga</th><th class="num"><span class="sr-only">Pesan</span></th></tr></thead><tbody>' +
      items.map(function (p) {
        var st = DN.productState(p), out = st.key === "out";
        return '<tr><td><strong>' + E(p.name) + '</strong><br><small class="muted">' + E(p.desc) + '</small></td>' +
          '<td>' + E(p.portion || "") + (p.stockNote ? '<br><small class="muted">Stok terbatas setiap hari</small>' : "") + '</td>' +
          '<td class="num tabnum">' + E(DN.rp(p.price)) + '</td>' +
          '<td class="num"><button class="btn btn-primary btn-sm" data-add="' + E(p.slug) + '"' + (out ? " disabled" : "") + '>' + (out ? "Habis" : p.options && p.options.length ? "Pilih" : "Tambah") + '</button></td></tr>';
      }).join("") +
      '</tbody></table></div>' +
      '<p class="muted" style="margin:18px 0 0;font-size:.92rem">Pilih sambal sachet, mayonaise, atau sambal geprek sebelum menambahkan ke keranjang. Ongkir pengantaran dikonfirmasi lewat WhatsApp.</p></div></section>');
  };

  /* ---------- home ---------- */
  R.beranda = function () {
    var s = DN.data.settings, st = DN.storeStatus();
    var featured = DN.data.products.filter(function (p) { return p.featured && p.active; }).slice(0, 6);
    var approved = DN.data.reviews.filter(function (r) { return r.approved; }).slice(0, 3);
    var bothServices = s.services.pickup && s.services.delivery;
    var marquee = DN.data.products.filter(function (p) { return p.active; }).map(function (p) { return '<span>' + E(p.name) + '</span>'; }).join("");
    app(
      '<section class="hero"><div class="wrap hero-grid">' +
      '<div><p class="eyebrow">AYAM PANGGANG &amp; HIDANGAN RUMAHAN</p>' +
      '<h1>Sajian Hangat, Rasa yang Selalu Dirindukan.</h1>' +
      '<p class="lede">Nikmati ayam panggang dengan saus jamur khas, sambal pilihan, dan hidangan rumahan yang disiapkan dengan perhatian pada rasa, kebersihan, serta kualitas sajian.</p>' +
      '<div class="hero-cta"><button class="btn btn-paprika" data-go="menu">Lihat Menu</button><button class="btn btn-ghost" data-go="menu">Pesan Sekarang</button></div>' +
      '<div class="hero-badges"><span class="chip">' + E(DN.hoursLine()) + '</span>' +
      (bothServices ? '<span class="chip">Pesan untuk diantar atau diambil langsung</span>' : "") +
      '<span class="chip">' + E(st.label) + '</span></div></div>' +
      '<div class="hero-collage" data-collage>' +
      '<figure class="fl fl-1" data-px="10" style="--r:-4deg"><img src="images/wings-party.jpg" alt="Wings Party 9 pcs dalam kotak, ayam goreng crispy"></figure>' +
      '<figure class="fl fl-2" data-px="22" style="--r:5deg"><img src="images/karage-geprek.jpg" alt="Karage Geprek Style"></figure>' +
      '<figure class="fl fl-3" data-px="14" style="--r:-2deg"><img src="images/paket-bertiga.jpg" alt="Paket Bertiga dalam kotak styrofoam"></figure>' +
      '<span class="hero-tag">Wings Party 9 pcs · ' + E(DN.rp(50000)) + '</span></div>' +
      '</div></section>' +
      '<div class="mq" aria-hidden="true"><div>' + marquee + marquee + '</div></div>' +

      '<section class="section"><div class="wrap"><div class="section-head"><div><h2>Menu pilihan</h2></div><p>Menu favorit yang paling sering dipesan. Harga dan stok diperbarui dari data toko.</p></div>' +
      '<div class="menu-grid">' + featured.map(DN.cardHtml).join("") + '</div>' +
      '<div style="text-align:center;margin-top:30px"><button class="btn btn-primary" data-go="menu">Lihat semua menu</button></div></div></section>' +

      '<section class="section" style="padding-top:0"><div class="wrap"><div class="section-head"><h2>Cara memesan</h2></div>' +
      '<ol class="steps"><li><h3>Pilih menu</h3><p>Buka menu, sesuaikan pilihan sambal dan catatan.</p></li>' +
      '<li><h3>Masukkan ke keranjang</h3><p>Atur jumlah. Stok dicek otomatis.</p></li>' +
      '<li><h3>Atur jadwal</h3><p>Pilih ambil di tempat atau pesan antar, lalu pilih jam.</p></li>' +
      '<li><h3>Masuk dan bayar</h3><p>Masuk ke akunmu, pilih pembayaran, lalu buat pesanan. Pesananmu bisa dilacak di Akun saya.</p></li></ol></div></section>' +

      (approved.length ? '<section class="section" style="padding-top:0"><div class="wrap"><div class="section-head"><h2>Kata pelanggan</h2><p>Ulasan dari pelanggan yang sudah kami periksa.</p></div>' +
        '<div class="review-list">' + approved.map(function (r) {
          return '<article class="review"><div class="stars" aria-label="' + r.rating + ' dari 5 bintang">' + "★★★★★".slice(0, r.rating) + '</div><p style="margin:6px 0">' + E(r.comment) + '</p><small class="muted">' + E(r.name) + '</small></article>';
        }).join("") + '</div></div></section>' : "") +

      '<section class="section" style="padding-top:0"><div class="wrap"><div class="cta-band">' +
      '<div><p class="kicker">Katering</p><h2>Acara keluarga, kantor, atau arisan?</h2>' +
      '<p>Kirim jumlah porsi, tanggal, dan lokasi. Tim kami menyiapkan penawaran sesuai kapasitas.</p></div>' +
      '<button class="btn btn-primary" data-go="katering">Minta penawaran</button></div></div></section>'
    );
  };
})();
