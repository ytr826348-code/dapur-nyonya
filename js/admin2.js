/* Dapur Nyonya admin, part 2: products, stock, vouchers, catering, reviews, reports, settings, log. */
(function () {
  var DN = window.DN, E = DN.esc, ADM = DN.ui.adm;
  var S = DN.adminSections;

  /* Downloads are optional. Show export buttons only when the viewer's page can save files. */
  DN.dl = null;
  try {
    if (window.claude && window.claude.use) {
      window.claude.use("downloads").then(function (ns) {
        DN.dl = ns || null;
        document.querySelectorAll("[data-dl]").forEach(function (el) { el.hidden = !DN.dl; });
      }, function () {});
    }
  } catch (e) {}
  DN.saveFile = function (filename, text) {
    if (!DN.dl) { DN.toast("Unduh tidak tersedia di tampilan ini. Gunakan Salin.", "err"); return; }
    DN.dl.save({ filename: filename, data: text }).then(function () {
      DN.toast("Berkas siap disimpan");
    }, function (err) {
      if (err && err.code === "declined") return;
      DN.toast("Berkas belum bisa disimpan di tampilan ini.", "err");
    });
  };
  var dlHidden = function () { return DN.dl ? "" : " hidden"; };
  DN.dlHidden = dlHidden;

  function csvEscape(v) { var s = String(v == null ? "" : v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }

  /* ---------- products ---------- */
  S.produk = function () {
    var rows = DN.data.products.map(function (p) {
      return '<tr><td><img src="' + E(p.img) + '" alt="" style="width:44px;height:44px;border-radius:10px;object-fit:cover;vertical-align:middle;margin-right:10px">' + E(p.name) + (p.featured ? '<span class="tag">Unggulan</span>' : "") + (p.rec ? '<span class="tag">Rekomendasi</span>' : "") + '</td>' +
        '<td>' + E(DN.category(p.cat).name) + '</td>' +
        '<td class="num">' + (p.price != null ? E(DN.rp(p.price)) : '<span class="muted">Belum dikonfirmasi</span>') + '</td>' +
        '<td><label class="switch"><input type="checkbox" data-pt="available" data-id="' + E(p.id) + '"' + (p.available ? " checked" : "") + '><span>' + (p.available ? "Tersedia" : "Habis") + '</span></label></td>' +
        '<td><label class="switch"><input type="checkbox" data-pt="active" data-id="' + E(p.id) + '"' + (p.active ? " checked" : "") + '><span>' + (p.active ? "Tampil" : "Sembunyi") + '</span></label></td>' +
        '<td><button class="btn btn-ghost btn-sm" data-a="pedit" data-id="' + E(p.id) + '">Ubah</button></td></tr>';
    }).join("");
    return '<div class="admin-top"><div><h1>Produk</h1><p>Nama, harga, dan ketersediaan menu. Harga kosong berarti belum dikonfirmasi dan tidak bisa dipesan lewat website.</p></div>' +
      '<div class="actions"><button class="btn btn-primary btn-sm" data-a="pnew">+ Tambah produk</button></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>Produk</th><th>Kategori</th><th class="num">Harga</th><th>Ketersediaan</th><th>Tampil di website</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  };
  function productForm(p) {
    var isNew = !p;
    p = p || { id: "", name: "", desc: "", price: null, cat: "geprek", portion: "1 porsi", img: "", active: true, available: true, featured: false, rec: false, options: [] };
    var cats = window.DN_CATEGORIES.map(function (c) { return '<option value="' + c.id + '"' + (c.id === p.cat ? " selected" : "") + '>' + E(c.name) + '</option>'; }).join("");
    return '<form id="product-form" class="form" novalidate data-id="' + E(p.id) + '" data-new="' + (isNew ? 1 : 0) + '">' +
      '<div class="form-row two"><div class="inline-field"><label for="pf-name">Nama menu</label><input id="pf-name" required maxlength="60" value="' + E(p.name) + '"></div>' +
      '<div class="inline-field"><label for="pf-cat">Kategori</label><select id="pf-cat">' + cats + '</select></div></div>' +
      '<div class="inline-field"><label for="pf-desc">Deskripsi</label><textarea id="pf-desc" rows="2" maxlength="240">' + E(p.desc) + '</textarea></div>' +
      '<div class="form-row"><div class="inline-field"><label for="pf-price">Harga (Rp)</label><input id="pf-price" type="number" min="0" step="500" inputmode="numeric" value="' + (p.price != null ? p.price : "") + '" placeholder="Kosongkan jika belum dikonfirmasi"></div>' +
      '<div class="inline-field"><label for="pf-portion">Porsi</label><input id="pf-portion" maxlength="40" value="' + E(p.portion || "") + '"></div>' +
      '<div class="inline-field"><label for="pf-img">Foto (opsional, maks. 350 KB)</label><input id="pf-img" type="file" accept="image/*"></div>' +
      '<div class="inline-field"><span class="label" style="font-size:.82rem;font-weight:600">Pilihan</span><p class="muted" style="margin:6px 0 0;font-size:.88rem">' + (p.options && p.options.length ? E(p.options.map(function (g) { return g.name; }).join(", ")) : "Tidak ada") + '</p></div></div>' +
      '<div class="actions"><label class="switch"><input type="checkbox" id="pf-active"' + (p.active ? " checked" : "") + '><span>Tampil di website</span></label>' +
      '<label class="switch"><input type="checkbox" id="pf-avail"' + (p.available ? " checked" : "") + '><span>Tersedia</span></label>' +
      '<label class="switch"><input type="checkbox" id="pf-feat"' + (p.featured ? " checked" : "") + '><span>Menu unggulan</span></label>' +
      '<label class="switch"><input type="checkbox" id="pf-rec"' + (p.rec ? " checked" : "") + '><span>Label rekomendasi</span></label></div>' +
      '<div id="pf-err" class="form-error hidden" role="alert" style="margin-top:12px"></div>' +
      '<div class="actions" style="margin-top:14px"><button class="btn btn-primary" type="submit">Simpan</button>' +
      (isNew ? "" : '<button class="btn btn-ghost" type="button" data-a="pdel" data-id="' + E(p.id) + '" style="margin-left:auto;color:var(--brick);border-color:var(--brick)">Arsipkan</button>') + '</div></form>';
  }
  DN.openProductForm = function (id) {
    var p = id ? DN.product(id) : null;
    DN.openModal(p ? "Ubah " + p.name : "Produk baru", productForm(p), true);
    var form = document.getElementById("product-form");
    var file = document.getElementById("pf-img"), imgData = null;
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      if (f.size > 350 * 1024) { document.getElementById("pf-err").textContent = "Foto terlalu besar. Pilih berkas di bawah 350 KB."; document.getElementById("pf-err").classList.remove("hidden"); file.value = ""; return; }
      var r = new FileReader();
      r.onload = function () { imgData = r.result; document.getElementById("pf-err").classList.add("hidden"); };
      r.readAsDataURL(f);
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("pf-err");
      var name = document.getElementById("pf-name").value.trim();
      var priceRaw = document.getElementById("pf-price").value.trim();
      var price = priceRaw === "" ? null : Math.round(Number(priceRaw));
      if (!name) { err.textContent = "Isi nama menu."; err.classList.remove("hidden"); return; }
      if (price !== null && (!(price >= 0) || isNaN(price))) { err.textContent = "Harga harus angka 0 atau lebih."; err.classList.remove("hidden"); return; }
      var data = {
        name: name, desc: document.getElementById("pf-desc").value.trim(), price: price,
        cat: document.getElementById("pf-cat").value, portion: document.getElementById("pf-portion").value.trim(),
        active: document.getElementById("pf-active").checked, available: document.getElementById("pf-avail").checked,
        featured: document.getElementById("pf-feat").checked, rec: document.getElementById("pf-rec").checked
      };
      if (imgData) data.img = imgData;
      if (form.getAttribute("data-new") === "1") {
        var slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "menu";
        data = Object.assign({ id: "p-" + DN.uid(6).toLowerCase(), slug: slug + "-" + DN.uid(3).toLowerCase(), img: imgData || "images/ayam-crispy.jpg", options: [], stockNote: false, dailyStock: null }, data);
        DN.data.products.push(data);
        DN.log("Produk ditambahkan", name);
      } else {
        var p = DN.product(form.getAttribute("data-id"));
        Object.assign(p, data);
        DN.log("Produk diubah", name);
      }
      DN.save(); DN.closeModal(); DN.toast("Produk disimpan"); DN.repaintAdmin();
    });
  };
  function archive(id) {
    var p = DN.product(id); if (!p) return;
    p.active = false; DN.log("Produk disembunyikan", p.name); DN.save();
    DN.closeModal(); DN.toast(p.name + " disembunyikan dari website"); DN.repaintAdmin();
  }

  /* ---------- stock ---------- */
  S.stok = function () {
    var today = DN.todayKey();
    var rows = DN.data.products.filter(function (p) { return p.active; }).map(function (p) {
      var sold = DN.soldOn(p.id, today), r = DN.remaining(p);
      var st = DN.productState(p);
      return '<tr><td>' + E(p.name) + '</td>' +
        '<td><input class="small-input tabnum" type="number" min="0" max="9999" inputmode="numeric" placeholder="Tidak dibatasi" value="' + (p.dailyStock != null ? p.dailyStock : "") + '" data-stock="' + E(p.id) + '" aria-label="Stok harian ' + E(p.name) + '"></td>' +
        '<td class="num tabnum">' + sold + '</td><td class="num tabnum">' + (r == null ? "—" : r) + '</td>' +
        '<td>' + (st.key === "ok" ? DN.pill("paid", st.label) : st.key === "unpriced" ? DN.pill("unpaid", st.label) : DN.pill(st.key === "low" ? "waiting" : "rejected", st.label)) + '</td>' +
        '<td><label class="switch"><input type="checkbox" data-pt="available" data-id="' + E(p.id) + '"' + (p.available ? " checked" : "") + '><span>Tersedia</span></label></td></tr>';
    }).join("");
    return '<div class="admin-top"><div><h1>Stok</h1><p>Isi stok harian per menu. Pesanan yang masuk mengurangi sisa stok. Kosongkan kolom untuk tidak membatasi.</p></div>' +
      '<div class="actions"><button class="btn btn-ghost btn-sm" data-a="stok-reset">Kosongkan semua batas</button></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>Menu</th><th>Stok hari ini</th><th class="num">Terjual</th><th class="num">Sisa</th><th>Keterangan</th><th>Ketersediaan</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="muted" style="font-size:.88rem;margin-top:12px">Stok dihitung dari pesanan di perangkat ini. Sinkron antarperangkat memerlukan server.</p>';
  };

  /* ---------- vouchers ---------- */
  S.voucher = function () {
    var rows = DN.data.vouchers.map(function (v) {
      var kind = v.type === "percent" ? v.value + "%" : DN.rp(v.value);
      return '<tr><td><strong>' + E(v.code) + '</strong>' + (v.demo ? '<span class="tag tag-demo">Demo</span>' : "") + '</td><td>' + (v.type === "percent" ? "Persentase" : "Nominal") + '</td><td class="num">' + E(kind) + '</td>' +
        '<td class="num">' + (v.minPurchase ? E(DN.rp(v.minPurchase)) : "—") + '</td><td>' + E((v.startAt || "—") + " s/d " + (v.endAt || "—")) + '</td>' +
        '<td class="num tabnum">' + v.used + ' / ' + (v.quota != null ? v.quota : "∞") + '</td>' +
        '<td><label class="switch"><input type="checkbox" data-vt="' + E(v.id) + '"' + (v.active ? " checked" : "") + '><span>' + (v.active ? "Aktif" : "Nonaktif") + '</span></label></td>' +
        '<td><button class="btn btn-ghost btn-sm" data-a="vdel" data-id="' + E(v.id) + '">Hapus</button></td></tr>';
    }).join("");
    return '<div class="admin-top"><div><h1>Voucher</h1><p>Kode diskon divalidasi saat pesanan dibuat: periode, kuota, minimal belanja, dan status aktif.</p></div></div>' +
      '<div class="table-wrap" style="margin-bottom:18px"><table class="tbl"><thead><tr><th>Kode</th><th>Jenis</th><th class="num">Nilai</th><th class="num">Minimal</th><th>Periode</th><th class="num">Dipakai</th><th>Status</th><th></th></tr></thead><tbody>' + (rows || '<tr><td colspan="8" class="empty-row">Belum ada voucher.</td></tr>') + '</tbody></table></div>' +
      '<form id="voucher-form" class="panel form" novalidate><h3>Voucher baru</h3><div class="form-row">' +
      '<div class="inline-field"><label for="vf-code">Kode</label><input id="vf-code" maxlength="20" required style="text-transform:uppercase"></div>' +
      '<div class="inline-field"><label for="vf-type">Jenis</label><select id="vf-type"><option value="percent">Persentase (%)</option><option value="fixed">Nominal (Rp)</option></select></div>' +
      '<div class="inline-field"><label for="vf-value">Nilai</label><input id="vf-value" type="number" min="1" required inputmode="numeric"></div>' +
      '<div class="inline-field"><label for="vf-min">Minimal belanja (Rp)</label><input id="vf-min" type="number" min="0" inputmode="numeric" placeholder="Kosongkan jika tidak ada"></div>' +
      '<div class="inline-field"><label for="vf-start">Mulai</label><input id="vf-start" type="date"></div>' +
      '<div class="inline-field"><label for="vf-end">Berakhir</label><input id="vf-end" type="date"></div>' +
      '<div class="inline-field"><label for="vf-quota">Kuota</label><input id="vf-quota" type="number" min="1" inputmode="numeric" placeholder="Kosongkan jika tanpa batas"></div></div>' +
      '<div id="vf-err" class="form-error hidden" role="alert"></div><div><button class="btn btn-primary" type="submit">Simpan voucher</button></div></form>';
  };
  function bindVoucherForm() {
    var f = document.getElementById("voucher-form");
    if (!f) return;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var code = document.getElementById("vf-code").value.trim().toUpperCase(), type = document.getElementById("vf-type").value;
      var value = Number(document.getElementById("vf-value").value), min = document.getElementById("vf-min").value, quota = document.getElementById("vf-quota").value;
      var err = "";
      if (!/^[A-Z0-9]{3,20}$/.test(code)) err = "Kode 3–20 huruf atau angka tanpa spasi.";
      else if (DN.data.vouchers.some(function (v) { return v.code === code; })) err = "Kode sudah dipakai.";
      else if (!(value > 0)) err = "Nilai harus lebih dari 0.";
      else if (type === "percent" && value > 100) err = "Persentase tidak boleh lebih dari 100.";
      var box = document.getElementById("vf-err");
      if (err) { box.textContent = err; box.classList.remove("hidden"); return; }
      DN.data.vouchers.push({ id: "v-" + DN.uid(6).toLowerCase(), code: code, type: type, value: value, minPurchase: min === "" ? null : Number(min),
        startAt: document.getElementById("vf-start").value || null, endAt: document.getElementById("vf-end").value || null,
        quota: quota === "" ? null : Number(quota), used: 0, active: true, demo: false });
      DN.log("Voucher dibuat", code); DN.save(); DN.toast("Voucher " + code + " dibuat"); DN.repaintAdmin();
    });
  }

  /* ---------- catering ---------- */
  var CAT_STATUS = ["baru", "ditinjau", "penawaran dikirim", "disetujui", "ditolak", "selesai"];
  S.katering = function () {
    var rows = DN.data.catering.map(function (c) {
      return '<tr><td class="tabnum">' + E(DN.fmtDate(c.date)) + '<br><small class="muted">' + E(c.time || "") + '</small></td><td>' + E(c.name) + '<br><small class="muted tabnum">' + E(c.phone) + '</small></td>' +
        '<td>' + E(c.eventType) + '<br><small class="muted">' + E(c.location) + '</small></td><td class="num tabnum">' + c.portions + '</td>' +
        '<td><select data-cs="' + E(c.id) + '" aria-label="Status katering">' + CAT_STATUS.map(function (s) { return '<option' + (s === c.status ? " selected" : "") + '>' + s + '</option>'; }).join("") + '</select></td>' +
        '<td><input class="small-input tabnum" type="number" min="0" inputmode="numeric" placeholder="Rp" value="' + (c.quote || "") + '" data-cq="' + E(c.id) + '" aria-label="Nilai penawaran"></td>' +
        '<td><a href="https://wa.me/' + E(String(c.phone).replace(/\D/g, "").replace(/^0/, "62")) + '" target="_blank" rel="noopener">WhatsApp</a></td></tr>';
    }).join("");
    return '<div class="admin-top"><div><h1>Katering</h1><p>Permintaan penawaran dari halaman katering. Kirim penawaran setelah kapasitas dan area dicek.</p></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal acara</th><th>Pemesan</th><th>Acara</th><th class="num">Porsi</th><th>Status</th><th>Penawaran</th><th></th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="7" class="empty-row">Belum ada permintaan katering.</td></tr>') + '</tbody></table></div>';
  };

  /* ---------- reviews ---------- */
  S.ulasan = function () {
    var list = DN.data.reviews.slice().sort(function (a, b) { return Number(a.approved) - Number(b.approved); });
    var rows = list.map(function (r) {
      var p = DN.product(r.productId);
      return '<tr><td>' + E(p ? p.name : "Menu dihapus") + '<br><small class="muted tabnum">' + E(r.orderNo) + '</small></td><td class="tabnum">' + r.rating + ' / 5</td>' +
        '<td style="white-space:normal;max-width:360px">' + E(r.comment) + '<br><small class="muted">' + E(r.name) + ' · ' + E(DN.fmtStamp(r.createdAt)) + '</small></td>' +
        '<td>' + (r.approved ? DN.pill("paid", "Tampil") : DN.pill("waiting", "Menunggu")) + '</td>' +
        '<td class="actions">' + (r.approved ? "" : '<button class="btn btn-wa btn-sm" data-a="rapprove" data-id="' + E(r.id) + '">Setujui</button>') +
        '<button class="btn btn-ghost btn-sm" data-a="rdel" data-id="' + E(r.id) + '">Hapus</button></td></tr>';
    }).join("");
    return '<div class="admin-top"><div><h1>Ulasan</h1><p>Ulasan tampil di website hanya setelah disetujui. Ulasan dari pesanan selesai saja.</p></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>Menu</th><th>Bintang</th><th>Ulasan</th><th>Status</th><th></th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="5" class="empty-row">Belum ada ulasan masuk.</td></tr>') + '</tbody></table></div>';
  };

  /* ---------- reports ---------- */
  function rangeOrders(from, to) {
    return DN.data.orders.filter(function (o) { return o.dayKey >= from && o.dayKey <= to; });
  }
  function reportCsv(list) {
    var head = ["Nomor", "Tanggal", "Jam", "Pemesan", "Jenis", "Item", "Subtotal", "Diskon", "Total", "Pembayaran", "Status"];
    var lines = list.map(function (o) {
      return [o.no, o.dayKey, o.schedule.time, o.customer.name, o.type, o.items.map(function (l) { return l.qty + "x " + l.name; }).join("; "),
        o.subtotal, o.discount, o.total, DN.PAY_LABEL[o.payStatus] || o.payStatus, DN.STATUS_LABEL[o.status] || o.status].map(csvEscape).join(",");
    });
    return "﻿" + [head.join(",")].concat(lines).join("\r\n") + "\r\n";
  }
  S.laporan = function () {
    var today = DN.todayKey();
    var from = ADM.rf || DN.addDays(today, -6), to = ADM.rt || today;
    var list = rangeOrders(from, to), valid = list.filter(function (o) { return o.status !== "rejected" && o.status !== "cancelled"; });
    var omzet = valid.reduce(function (a, o) { return a + o.total; }, 0);
    var paid = list.filter(function (o) { return o.payStatus === "paid"; }).reduce(function (a, o) { return a + o.total; }, 0);
    var prod = {};
    valid.forEach(function (o) { o.items.forEach(function (l) { prod[l.name] = prod[l.name] || { qty: 0, rev: 0 }; prod[l.name].qty += l.qty; prod[l.name].rev += l.lineTotal || 0; }); });
    var prodRows = Object.keys(prod).sort(function (a, b) { return prod[b].rev - prod[a].rev; }).map(function (k) {
      return '<tr><td>' + E(k) + '</td><td class="num tabnum">' + prod[k].qty + '</td><td class="num tabnum">' + E(DN.rp(prod[k].rev)) + '</td></tr>';
    }).join("");
    return '<div class="admin-top"><div><h1>Laporan</h1><p>Ringkasan penjualan per periode. Omzet kotor, bukan laba.</p></div>' +
      '<div class="actions"><button class="btn btn-ghost btn-sm" data-a="copycsv">Salin CSV</button><button class="btn btn-primary btn-sm" data-a="dlcsv" data-dl' + dlHidden() + '>Unduh CSV</button></div></div>' +
      '<div class="toolbar admin-tb"><div class="inline-field"><label for="rf">Dari</label><input id="rf" type="date" value="' + from + '" data-rf></div><div class="inline-field"><label for="rt">Sampai</label><input id="rt" type="date" value="' + to + '" data-rt></div></div>' +
      '<div class="kpis" style="grid-template-columns:repeat(4,1fr)"><div class="kpi"><div class="k">Pesanan</div><div class="v tabnum">' + list.length + '</div></div>' +
      '<div class="kpi"><div class="k">Omzet kotor</div><div class="v">' + E(DN.rp(omzet)) + '</div></div>' +
      '<div class="kpi"><div class="k">Sudah lunas</div><div class="v">' + E(DN.rp(paid)) + '</div></div>' +
      '<div class="kpi"><div class="k">Rata-rata pesanan</div><div class="v">' + E(DN.rp(valid.length ? Math.round(omzet / valid.length) : 0)) + '</div></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>Menu terjual</th><th class="num">Porsi</th><th class="num">Omzet</th></tr></thead><tbody>' + (prodRows || '<tr><td colspan="3" class="empty-row">Tidak ada penjualan pada periode ini.</td></tr>') + '</tbody></table></div>';
  };
  DN.reportExport = function () {
    var from = ADM.rf || DN.addDays(DN.todayKey(), -6), to = ADM.rt || DN.todayKey();
    return { csv: reportCsv(rangeOrders(from, to)), name: "laporan-" + from + "-sd-" + to + ".csv" };
  };

  /* ---------- settings ---------- */
  S.pengaturan = function () {
    var s = DN.data.settings, P = s.payments, bank = s.bank || {};
    /* Senin dulu, Minggu terakhir. Indeks di data tetap mengikuti Date.getDay(). */
    var hoursRows = [1, 2, 3, 4, 5, 6, 0].map(function (d) {
      var h = (s.hours || [])[d] || { open: "10:00", close: "15:00", closed: false };
      return '<div class="hours-row"><strong>' + DN.DAY_NAMES[d] + '</strong>' +
        '<label class="switch"><input type="checkbox" data-hon="' + d + '"' + (h.closed ? "" : " checked") + '><span>Buka</span></label>' +
        '<div class="inline-field"><label for="ho-open-' + d + '">Jam buka</label><input id="ho-open-' + d + '" type="time" data-hopen="' + d + '" value="' + E(h.open) + '"></div>' +
        '<div class="inline-field"><label for="ho-close-' + d + '">Jam tutup</label><input id="ho-close-' + d + '" type="time" data-hclose="' + d + '" value="' + E(h.close) + '"></div></div>';
    }).join("");
    var payRows = Object.keys(P).map(function (k) {
      return '<div class="form-row two" style="align-items:start;border-top:1px solid #F0E4D5;padding-top:12px"><div class="inline-field"><label class="switch"><input type="checkbox" data-pay-on="' + k + '"' + (P[k].on ? " checked" : "") + '><span>Aktif</span></label></div>' +
        '<div class="inline-field"><label for="pl-' + k + '">Nama metode</label><input id="pl-' + k + '" data-pay-label="' + k + '" value="' + E(P[k].label) + '" maxlength="40"></div>' +
        '<div class="inline-field" style="grid-column:1/-1"><label for="pd-' + k + '">Keterangan untuk pelanggan</label><textarea id="pd-' + k + '" rows="2" data-pay-detail="' + k + '">' + E(P[k].detail) + '</textarea></div></div>';
    }).join("");
    return '<div class="admin-top"><div><h1>Pengaturan</h1><p>Profil usaha, jam operasional, layanan, dan metode pembayaran.</p></div></div>' +
      '<form id="settings-form" class="grid-2" style="grid-template-columns:1fr 1fr;gap:16px;align-items:start" novalidate>' +
      '<section class="panel form"><h3>Profil usaha</h3>' +
      '<div class="inline-field"><label for="st-name">Nama toko</label><input id="st-name" value="' + E(s.storeName) + '" maxlength="60"></div>' +
      '<div class="inline-field"><label for="st-addr">Alamat resmi</label><textarea id="st-addr" rows="2" placeholder="Isi setelah dikonfirmasi pemilik usaha">' + E(s.address || "") + '</textarea></div>' +
      '<div class="inline-field"><label for="st-ig">Instagram (opsional)</label><input id="st-ig" value="' + E(s.instagram || "") + '" placeholder="@akun"></div>' +
      '<p class="muted" style="font-size:.88rem;margin:0">WhatsApp pemesanan: <strong class="tabnum">' + E(window.DN_CONFIG.waDisplay) + '</strong>. Zona waktu: ' + E(window.DN_CONFIG.timezone) + '.</p></section>' +
      '<section class="panel form"><h3>Jam dan layanan</h3>' +
      '<label class="switch"><input type="checkbox" id="st-manual"' + (s.manualClosed ? " checked" : "") + '><span>Tutup sementara (pre-order tetap tersedia)</span></label>' +
      '<div class="actions"><label class="switch"><input type="checkbox" id="st-pickup"' + (s.services.pickup ? " checked" : "") + '><span>Ambil di tempat</span></label><label class="switch"><input type="checkbox" id="st-delivery"' + (s.services.delivery ? " checked" : "") + '><span>Pesan antar</span></label></div>' +
      '<div class="form-row two"><div class="inline-field"><label for="st-fee">Ongkir tetap (Rp)</label><input id="st-fee" type="number" min="0" inputmode="numeric" value="' + (s.deliveryFee != null ? s.deliveryFee : "") + '" placeholder="Kosong = dikonfirmasi WA"></div>' +
      '<div class="inline-field"><label for="st-min">Minimal pesan antar (Rp)</label><input id="st-min" type="number" min="0" inputmode="numeric" value="' + (s.minOrder != null ? s.minOrder : "") + '" placeholder="Kosong = tidak ada"></div></div>' +
      '<div class="inline-field"><label for="st-quota">Kuota pesanan per jam (kosong = tanpa batas)</label><input id="st-quota" type="number" min="1" inputmode="numeric" value="' + (s.slotQuota != null ? s.slotQuota : "") + '"></div>' +
      '<div class="inline-field"><label for="st-promo">Teks pengumuman (kosong = disembunyikan)</label><input id="st-promo" value="' + E(s.promoText || "") + '" maxlength="140"></div></section>' +
      '<section class="panel form" style="grid-column:1/-1"><h3>Jam operasional</h3><p class="muted" style="margin:0;font-size:.9rem">Atur jam buka tiap hari. Hari yang diberi tanda libur tidak menerima pesanan.</p>' + hoursRows + '</section>' +
      '<section class="panel form" style="grid-column:1/-1"><h3>Metode pembayaran</h3><p class="muted" style="margin:0;font-size:.9rem">Metode yang belum tersambung ke gateway diverifikasi manual oleh kasir.</p>' + payRows + '</section>' +
      '<section class="panel form" style="grid-column:1/-1"><h3>Rekening transfer dan QRIS</h3>' +
      '<p class="muted" style="margin:0;font-size:.9rem">Kosongkan jika belum ada. Pelanggan akan melihat keterangan "belum tersedia", bukan rekening atau QR sementara.</p>' +
      '<div class="form-row two"><div class="inline-field"><label for="st-bank-name">Nama bank</label><input id="st-bank-name" value="' + E(bank.name || "") + '" maxlength="40" placeholder="Contoh: BCA"></div>' +
      '<div class="inline-field"><label for="st-bank-holder">Atas nama</label><input id="st-bank-holder" value="' + E(bank.holder || "") + '" maxlength="60"></div></div>' +
      '<div class="inline-field"><label for="st-bank-no">Nomor rekening</label><input id="st-bank-no" inputmode="numeric" value="' + E(bank.number || "") + '" maxlength="30"></div>' +
      '<div class="qris-admin"><div class="qr-thumb" id="st-qris-box">' + (s.qrImage ? '<img src="' + E(s.qrImage) + '" alt="QRIS saat ini">' : '<span>Belum ada QR</span>') + '</div>' +
      '<div><label class="btn btn-ghost btn-sm" for="st-qris-file">Pilih gambar QRIS</label><input id="st-qris-file" type="file" accept="image/*" class="sr-only"> ' +
      '<button type="button" class="btn btn-ghost btn-sm" data-a="qris-remove">Hapus QR</button>' +
      '<p class="muted" style="font-size:.85rem;margin:8px 0 0">Gunakan gambar QRIS asli dari bank atau penyedia. Jangan unggah gambar buatan sendiri.</p></div></div></section>' +
      '<div style="grid-column:1/-1;display:flex;gap:10px;align-items:center"><button class="btn btn-primary" type="submit">Simpan pengaturan</button><span id="st-msg" class="muted" aria-live="polite"></span></div></form>' +
      '<section class="panel form" style="margin-top:16px"><h3>Kata sandi owner</h3>' +
      '<p class="muted" style="margin:0;font-size:.9rem">Kata sandi ini dipakai untuk masuk ke panel bersama nomor WhatsApp toko. Ganti jika ada kemungkinan bocor. Perubahan tersimpan di perangkat ini.</p>' +
      '<div class="form-row two"><div class="inline-field"><label for="op-new">Kata sandi baru</label><input id="op-new" type="password" minlength="6" autocomplete="new-password"></div>' +
      '<div class="inline-field"><label for="op-new2">Ulangi kata sandi baru</label><input id="op-new2" type="password" minlength="6" autocomplete="new-password"></div></div>' +
      '<div class="actions"><button type="button" class="btn btn-ghost btn-sm" id="op-save">Ganti kata sandi</button><span id="op-msg" class="muted" aria-live="polite"></span></div></section>' + (DN.sheet ? DN.sheet.settingsHtml() : "");
  };
  /* QRIS image upload: saves the picked image straight away and updates the preview in place. */
  function bindQris() {
    var qf = document.getElementById("st-qris-file");
    if (!qf) return;
    qf.addEventListener("change", function () {
      var file = qf.files && qf.files[0];
      if (!file) return;
      DN.compressImage(file, 900, 300000).then(function (url) {
        DN.data.settings.qrImage = url;
        DN.log("QRIS diunggah", "");
        DN.save();
        var box = document.getElementById("st-qris-box");
        if (box) box.innerHTML = '<img src="' + E(url) + '" alt="QRIS saat ini">';
        DN.toast("QRIS tersimpan");
      }).catch(function (err) {
        DN.toast((err && err.message) || "QRIS belum bisa disimpan.", "err");
      });
    });
  }

  function bindSettings() {
    var f = document.getElementById("settings-form");
    if (!f) return;
    bindQris();
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = function (id) { return document.getElementById(id).value.trim(); };
      var num = function (id) { var x = v(id); return x === "" ? null : Math.max(0, Math.round(Number(x))); };
      var s = DN.data.settings;
      var hours = [], hoursErr = "";
      [1, 2, 3, 4, 5, 6, 0].forEach(function (d) {
        var on = f.querySelector('[data-hon="' + d + '"]').checked;
        var op = f.querySelector('[data-hopen="' + d + '"]').value, cl = f.querySelector('[data-hclose="' + d + '"]').value;
        if (on && (!op || !cl || DN.toMin(cl) <= DN.toMin(op))) hoursErr = hoursErr || ("Jam tutup " + DN.DAY_NAMES[d] + " harus setelah jam buka.");
        hours[d] = { open: op || "10:00", close: cl || "15:00", closed: !on };
      });
      if (hoursErr) { document.getElementById("st-msg").textContent = hoursErr; return; }
      if (!document.getElementById("st-pickup").checked && !document.getElementById("st-delivery").checked) { document.getElementById("st-msg").textContent = "Aktifkan minimal satu layanan."; return; }
      s.storeName = v("st-name") || s.storeName; s.address = v("st-addr") || null; s.instagram = v("st-ig") || null;
      s.hours = hours; s.manualClosed = document.getElementById("st-manual").checked;
      s.services = { pickup: document.getElementById("st-pickup").checked, delivery: document.getElementById("st-delivery").checked };
      s.deliveryFee = num("st-fee"); s.minOrder = num("st-min"); s.slotQuota = num("st-quota") || null; s.promoText = v("st-promo");
      Object.keys(s.payments).forEach(function (k) {
        var on = f.querySelector('[data-pay-on="' + k + '"]'), lb = f.querySelector('[data-pay-label="' + k + '"]'), dt = f.querySelector('[data-pay-detail="' + k + '"]');
        if (on) s.payments[k].on = on.checked;
        if (lb) s.payments[k].label = lb.value.trim() || s.payments[k].label;
        if (dt) s.payments[k].detail = dt.value.trim();
      });
      s.bank = { name: v("st-bank-name"), holder: v("st-bank-holder"), number: v("st-bank-no").replace(/\s+/g, "") };
      DN.log("Pengaturan disimpan", ""); DN.save(); DN.updateChrome();
      DN.toast("Pengaturan disimpan"); DN.repaintAdmin();
    });
  }

  /* ---------- activity log ---------- */
  S.log = function () {
    var rows = DN.data.logs.map(function (l) {
      return '<tr><td class="tabnum" style="white-space:nowrap">' + E(DN.fmtStamp(l.at)) + '</td><td>' + E(l.action) + '</td><td class="muted">' + E(l.detail) + '</td></tr>';
    }).join("");
    return '<div class="admin-top"><div><h1>Log aktivitas</h1><p>Perubahan harga, stok, status pesanan, pembayaran, dan pengaturan dicatat dengan waktu simpan.</p></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Aksi</th><th>Detail</th></tr></thead><tbody>' + (rows || '<tr><td colspan="3" class="empty-row">Belum ada aktivitas.</td></tr>') + '</tbody></table></div>';
  };

  /* ---------- admin-only events ---------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-a]");
    if (!el) return;
    var a = el.getAttribute("data-a");
    if (a === "pnew") return DN.openProductForm(null);
    if (a === "pedit") return DN.openProductForm(el.dataset.id);
    if (a === "pdel") return archive(el.dataset.id);
    if (a === "qris-remove") {
      DN.data.settings.qrImage = null; DN.log("QRIS dihapus", ""); DN.save();
      var qb = document.getElementById("st-qris-box"); if (qb) qb.innerHTML = "<span>Belum ada QR</span>";
      DN.toast("QRIS dihapus"); return;
    }
    if (a === "stok-reset") { DN.data.products.forEach(function (p) { p.dailyStock = null; }); DN.log("Batas stok dikosongkan", ""); DN.save(); DN.toast("Batas stok dikosongkan"); return DN.repaintAdmin(); }
    if (a === "vdel") { var v = DN.data.vouchers.find(function (x) { return x.id === el.dataset.id; }); DN.data.vouchers = DN.data.vouchers.filter(function (x) { return x.id !== el.dataset.id; }); if (v) DN.log("Voucher dihapus", v.code); DN.save(); return DN.repaintAdmin(); }
    if (a === "rapprove") { var r = DN.data.reviews.find(function (x) { return x.id === el.dataset.id; }); if (r) { r.approved = true; DN.log("Ulasan disetujui", ""); DN.save(); DN.toast("Ulasan ditampilkan"); } return DN.repaintAdmin(); }
    if (a === "rdel") { DN.data.reviews = DN.data.reviews.filter(function (x) { return x.id !== el.dataset.id; }); DN.log("Ulasan dihapus", ""); DN.save(); return DN.repaintAdmin(); }
    if (a === "copycsv" || a === "dlcsv") {
      var ex = DN.reportExport();
      if (a === "dlcsv") return DN.saveFile(ex.name, ex.csv);
      if (!navigator.clipboard) return DN.toast("Salin tidak tersedia di tampilan ini.", "err");
      return navigator.clipboard.writeText(ex.csv).then(function () { DN.toast("CSV tersalin"); }, function () { DN.toast("Salin tidak diizinkan di tampilan ini.", "err"); });
    }
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.pt) {
      var p = DN.product(t.dataset.id); if (!p) return;
      p[t.dataset.pt] = t.checked; DN.log((t.dataset.pt === "available" ? "Ketersediaan " : "Tampil ") + p.name, t.checked ? "on" : "off"); DN.save(); return DN.repaintAdmin();
    }
    if (t.dataset && t.dataset.stock != null && t.hasAttribute("data-stock")) {
      var q = t.value === "" ? null : Math.max(0, Math.round(Number(t.value)));
      var sp = DN.product(t.dataset.stock); if (!sp) return;
      sp.dailyStock = q; DN.log("Stok harian diubah", sp.name + " · " + (q == null ? "tanpa batas" : q)); DN.save(); return DN.repaintAdmin();
    }
    if (t.hasAttribute && t.hasAttribute("data-vt")) {
      var vv = DN.data.vouchers.find(function (x) { return x.id === t.getAttribute("data-vt"); });
      if (vv) { vv.active = t.checked; DN.log("Voucher " + (vv.active ? "diaktifkan" : "dinonaktifkan"), vv.code); DN.save(); } return DN.repaintAdmin();
    }
    if (t.hasAttribute && t.hasAttribute("data-cs")) {
      var c = DN.data.catering.find(function (x) { return x.id === t.getAttribute("data-cs"); });
      if (c) { c.status = t.value; DN.log("Katering: " + t.value, c.name); DN.save(); } return;
    }
    if (t.hasAttribute && t.hasAttribute("data-cq")) {
      var cq = DN.data.catering.find(function (x) { return x.id === t.getAttribute("data-cq"); });
      if (cq) { cq.quote = t.value === "" ? null : Number(t.value); DN.log("Penawaran katering", cq.name); DN.save(); } return;
    }
    if (t.hasAttribute && t.hasAttribute("data-rf")) { ADM.rf = t.value; return DN.repaintAdmin(); }
    if (t.hasAttribute && t.hasAttribute("data-rt")) { ADM.rt = t.value; return DN.repaintAdmin(); }
  });

  /* Bind forms that are rendered into the admin area after each paint. */
  function bindOwnerPass() {
    var btn = document.getElementById("op-save");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var a = document.getElementById("op-new").value, b = document.getElementById("op-new2").value;
      var msg = document.getElementById("op-msg");
      if (a.length < 6) { msg.textContent = "Kata sandi minimal 6 karakter."; return; }
      if (a !== b) { msg.textContent = "Dua kata sandi belum sama."; return; }
      DN.setOwnerPass(a);
      document.getElementById("op-new").value = ""; document.getElementById("op-new2").value = "";
      msg.textContent = "Kata sandi owner sudah diganti.";
      DN.toast("Kata sandi owner diganti");
    });
  }

  DN.afterPaint = function () {
    if (ADM.section === "voucher") bindVoucherForm();
    if (ADM.section === "pengaturan") { bindSettings(); bindOwnerPass(); if (DN.sheet) DN.sheet.bindSettings(); }
  };
  DN.reportCsv = reportCsv;
})();
