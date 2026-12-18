/* Dapur Nyonya admin, part 1: shell, login, dashboard, orders, kitchen.
   Client-side login is a demo gate only. Real admin access must be enforced on a server. */
(function () {
  var DN = window.DN, E = DN.esc, R = DN.routes;
  DN.ui.adm = DN.ui.adm || { section: "dashboard", f: { q: "", status: "all", pay: "all", type: "all", day: "today" }, view: "table" };
  var ADM = DN.ui.adm;
  var NAV = [["dashboard", "Dashboard"], ["pesanan", "Pesanan"], ["dapur", "Dapur"], ["produk", "Produk"], ["stok", "Stok"],
    ["voucher", "Voucher"], ["katering", "Katering"], ["ulasan", "Ulasan"], ["laporan", "Laporan"], ["pengaturan", "Pengaturan"], ["log", "Log"]];
  var ACTIVE = ["waiting", "confirmed", "cooking", "ready"];
  var NEXT = {
    waiting: [["confirmed", "Terima pesanan", "btn-primary"], ["rejected", "Tolak", "btn-ghost"]],
    confirmed: [["cooking", "Mulai disiapkan", "btn-primary"], ["cancelled", "Batalkan", "btn-ghost"]],
    cooking: [["ready", "Tandai siap", "btn-primary"]],
    ready: [["done", "Selesaikan", "btn-primary"]],
    done: [], rejected: [], cancelled: []
  };
  DN.STATUS_ORDER = ["waiting", "confirmed", "cooking", "ready", "done", "rejected", "cancelled"];

  function waPhone(p) { var d = String(p || "").replace(/\D/g, ""); return d.indexOf("0") === 0 ? "62" + d.slice(1) : d; }
  DN.pill = function (kind, label) { return '<span class="pill pill-' + kind + '">' + E(label) + '</span>'; };
  DN.statusPill = function (s) { return DN.pill(s, DN.STATUS_LABEL[s] || s); };
  DN.payPill = function (p) { return DN.pill(p, DN.PAY_LABEL[p] || p); };

  /* ---------- shell ---------- */
  function counts() {
    var o = DN.data.orders;
    return {
      orders: o.filter(function (x) { return x.status === "waiting"; }).length,
      kitchen: o.filter(function (x) { return x.status === "confirmed" || x.status === "cooking"; }).length,
      reviews: DN.data.reviews.filter(function (r) { return !r.approved; }).length,
      catering: DN.data.catering.filter(function (c) { return c.status === "baru"; }).length
    };
  }
  function navHtml() {
    var c = counts();
    var badge = { pesanan: c.orders, dapur: c.kitchen, ulasan: c.reviews, katering: c.catering };
    return NAV.map(function (n) {
      var b = badge[n[0]] ? '<span class="count-badge tabnum">' + badge[n[0]] + '</span>' : "";
      return '<button type="button" data-a="sec" data-sec="' + n[0] + '"' + (ADM.section === n[0] ? ' aria-current="page"' : "") + '><span>' + n[1] + '</span>' + b + '</button>';
    }).join("");
  }
  function shell() {
    document.getElementById("app").innerHTML = '<div class="admin">' +
      '<nav class="admin-nav" aria-label="Menu admin"><h2>PANEL ADMIN</h2><div id="adm-nav">' + navHtml() + '</div>' +
      '<button type="button" data-a="logout" style="margin-top:18px;color:#BFA383">Keluar</button></nav>' +
      '<div class="admin-main" id="adm-main" aria-live="polite"></div></div>';
    paintSection();
  }
  function paintSection() {
    var s = ADM.section, fn = DN.adminSections[s] || DN.adminSections.dashboard;
    document.getElementById("adm-main").innerHTML = fn();
    var nav = document.getElementById("adm-nav");
    if (nav) nav.innerHTML = navHtml();
    if (DN.afterPaint) DN.afterPaint();
    DN.reveal();
  }
  DN.repaintAdmin = function () { if (document.getElementById("adm-main")) paintSection(); };
  DN.refreshAdminNav = function () { var nav = document.getElementById("adm-nav"); if (nav) nav.innerHTML = navHtml(); };
  DN.adminSections = {};

  /* Panel hanya terbuka untuk sesi owner. Tamu dan pembeli melihat form masuk biasa, tanpa penjelasan lain. */
  R.admin = function () {
    if (!DN.ownerSession()) {
      DN.current.name = "akun";
      document.body.dataset.view = "akun";
      return R.akun({ next: "admin" });
    }
    if (!document.querySelector(".admin")) shell(); else paintSection();
  };

  /* ---------- dashboard ---------- */
  function sumOf(list) { return list.reduce(function (a, o) { return a + o.total; }, 0); }
  function valid(o) { return o.status !== "rejected" && o.status !== "cancelled"; }
  function lastDays(n) { var t = DN.todayKey(), out = []; for (var i = n - 1; i >= 0; i--) out.push(DN.addDays(t, -i)); return out; }

  function barChart(days) {
    var orders = DN.data.orders;
    var vals = days.map(function (d) { return sumOf(orders.filter(function (o) { return o.dayKey === d && valid(o); })); });
    var max = Math.max.apply(null, vals.concat([1])), top = Math.ceil(max / 50000) * 50000 || 50000;
    var W = 620, H = 230, L = 52, B = 30, T = 10, bw = (W - L - 10) / days.length;
    var grid = "", bars = "", today = DN.todayKey();
    for (var g = 0; g <= 4; g++) {
      var v = top * g / 4, y = T + (H - B - T) * (1 - g / 4);
      grid += '<line x1="' + L + '" x2="' + (W - 6) + '" y1="' + y + '" y2="' + y + '" stroke="#E9D8C8" stroke-width="1"/>' +
        '<text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + (v >= 1000 ? Math.round(v / 1000) + "rb" : v) + '</text>';
    }
    days.forEach(function (d, i) {
      var h = (H - B - T) * vals[i] / top, x = L + i * bw + bw * 0.18, w = bw * 0.64, y = H - B - h;
      var isToday = d === today;
      var label = new Date(d + "T12:00:00").toLocaleDateString("id-ID", { weekday: "short" });
      bars += '<g class="bar-tip"><title>' + E(DN.fmtDate(d)) + ': ' + E(DN.rp(vals[i])) + '</title>' +
        '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(h, 1).toFixed(1) + '" rx="6" fill="' + (isToday ? "#E5A13A" : "#71351F") + '"/></g>' +
        '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle">' + E(label) + '</text>';
    });
    return '<svg class="bars" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Omzet 7 hari terakhir">' + grid + bars + '</svg>';
  }

  DN.adminSections.dashboard = function () {
    var t = DN.todayKey(), o = DN.data.orders, days = lastDays(7);
    var today = o.filter(function (x) { return x.dayKey === t; });
    var omzet = sumOf(today.filter(valid)), paid = sumOf(today.filter(function (x) { return x.payStatus === "paid"; }));
    var waiting = o.filter(function (x) { return x.status === "waiting"; }).length;
    var inProc = o.filter(function (x) { return x.status === "confirmed" || x.status === "cooking"; }).length;
    var doneToday = today.filter(function (x) { return x.status === "done"; }).length;
    var week = o.filter(function (x) { return days.indexOf(x.dayKey) >= 0 && valid(x); });
    var tops = {};
    week.forEach(function (x) { x.items.forEach(function (l) { var k = l.name; tops[k] = tops[k] || { qty: 0, rev: 0 }; tops[k].qty += l.qty; tops[k].rev += l.lineTotal || 0; }); });
    var topList = Object.keys(tops).map(function (k) { return { name: k, qty: tops[k].qty, rev: tops[k].rev }; })
      .sort(function (a, b) { return b.qty - a.qty || b.rev - a.rev; }).slice(0, 5);
    var low = DN.data.products.filter(function (p) {
      if (!p.active) return false;
      if (!p.available) return true;
      var r = DN.remaining(p); return r != null && r <= 5;
    });
    var hasDemo = o.some(function (x) { return x.demo; });
    var recent = o.slice(0, 6);
    var logs = DN.data.logs.slice(0, 6);
    return '<div class="admin-top"><div><h1>Dashboard</h1><p>' + E(DN.fmtDate(t)) + ' · ' + E(DN.storeStatus().label) + '</p></div>' +
      '<div class="actions"><button class="btn btn-primary btn-sm" data-a="manual">+ Pesanan manual</button></div></div>' +
      (hasDemo ? '<div class="demo-note"><span>Data contoh (demo) ikut tampil. Hapus sebelum toko dipakai sungguhan.</span><button class="btn btn-ghost btn-sm" data-a="demo-remove">Hapus data demo</button></div>' : "") +
      '<div class="kpis">' +
      '<div class="kpi"><div class="k">Omzet hari ini</div><div class="v">' + E(DN.rp(omzet)) + '</div></div>' +
      '<div class="kpi"><div class="k">Pembayaran diterima</div><div class="v">' + E(DN.rp(paid)) + '</div></div>' +
      '<div class="kpi"><div class="k">Pesanan hari ini</div><div class="v tabnum">' + today.length + '</div></div>' +
      '<div class="kpi' + (waiting ? " attn" : "") + '"><div class="k">Menunggu konfirmasi</div><div class="v tabnum">' + waiting + '</div></div>' +
      '<div class="kpi"><div class="k">Sedang diproses</div><div class="v tabnum">' + inProc + '</div></div>' +
      '<div class="kpi"><div class="k">Selesai hari ini</div><div class="v tabnum">' + doneToday + '</div></div></div>' +
      '<div class="grid-2"><div class="panel"><h3>Omzet 7 hari terakhir</h3><p class="sub">Omzet kotor, bukan laba. Laba belum dihitung karena biaya bahan belum dicatat.</p>' + barChart(days) + '</div>' +
      '<div class="panel"><h3>Menu terlaris, 7 hari</h3>' + (topList.length ? '<div class="list">' + topList.map(function (x) {
        return '<div class="row"><span>' + E(x.name) + '</span><span class="tabnum"><strong>' + x.qty + '</strong> porsi · ' + E(DN.rp(x.rev)) + '</span></div>';
      }).join("") + '</div>' : '<p class="muted">Belum ada penjualan dalam 7 hari terakhir.</p>') +
      '<h3 style="margin-top:18px">Stok perlu perhatian</h3>' + (low.length ? '<div class="list">' + low.map(function (p) {
        var r = DN.remaining(p);
        return '<div class="row"><span>' + E(p.name) + '</span><span>' + (!p.available ? DN.pill("rejected", "Habis") : DN.pill("waiting", "Sisa " + r)) + '</span></div>';
      }).join("") + '</div>' : '<p class="muted">Semua stok aman.</p>') + '</div></div>' +
      '<div class="grid-3"><div class="panel"><h3>Pesanan terbaru</h3><div class="table-wrap" style="border:0"><table class="tbl" style="min-width:0"><tbody>' +
      (recent.length ? recent.map(function (x) {
        return '<tr><td><button class="link-btn" data-a="order" data-id="' + E(x.no) + '">' + E(x.no) + '</button>' + (x.demo ? '<span class="tag tag-demo">Demo</span>' : "") + '</td><td>' + E(x.customer.name) + '</td><td class="num">' + E(DN.rp(x.total)) + '</td><td>' + DN.statusPill(x.status) + '</td></tr>';
      }).join("") : '<tr><td class="empty-row">Belum ada pesanan.</td></tr>') + '</tbody></table></div></div>' +
      '<div class="panel"><h3>Aktivitas terbaru</h3>' + (logs.length ? '<div class="list">' + logs.map(function (l) {
        return '<div class="row"><span>' + E(l.action) + (l.detail ? ' <span class="muted">· ' + E(l.detail) + '</span>' : "") + '</span><span class="muted tabnum" style="white-space:nowrap">' + E(DN.fmtStamp(l.at)) + '</span></div>';
      }).join("") + '</div>' : '<p class="muted">Belum ada aktivitas.</p>') + '</div></div>';
  };

  /* ---------- orders ---------- */
  function filteredOrders() {
    var f = ADM.f, t = DN.todayKey(), q = f.q.toLowerCase();
    return DN.data.orders.filter(function (o) {
      if (f.status !== "all" && o.status !== f.status) return false;
      if (f.pay !== "all" && o.payStatus !== f.pay) return false;
      if (f.type !== "all" && o.type !== f.type) return false;
      if (f.day === "today" && o.dayKey !== t) return false;
      if (f.day === "week" && o.dayKey < DN.addDays(t, -6)) return false;
      if (q && (o.no + " " + o.customer.name + " " + o.customer.phone).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function ordersTable(list) {
    if (!list.length) return '<div class="table-wrap"><p class="empty-row">Tidak ada pesanan yang cocok dengan filter.</p></div>';
    return '<div class="table-wrap"><table class="tbl"><thead><tr><th>Nomor</th><th>Dibuat</th><th>Pemesan</th><th>Jenis & jadwal</th><th class="num">Item</th><th class="num">Total</th><th>Pembayaran</th><th>Status</th><th></th></tr></thead><tbody>' +
      list.map(function (o) {
        var items = o.items.reduce(function (a, l) { return a + l.qty; }, 0);
        return '<tr><td class="tabnum"><strong>' + E(o.no) + '</strong>' + (o.demo ? '<span class="tag tag-demo">Demo</span>' : "") + (o.origin === "manual" ? '<span class="tag">WA</span>' : "") + '</td>' +
          '<td>' + E(DN.fmtStamp(o.createdAt)) + '</td><td>' + E(o.customer.name) + '<br><small class="muted tabnum">' + E(o.customer.phone) + '</small></td>' +
          '<td>' + (o.type === "delivery" ? "Antar" : "Ambil") + '<br><small class="muted">' + E(DN.fmtDate(o.schedule.date)) + ' · ' + E(o.schedule.time) + '</small></td>' +
          '<td class="num">' + items + '</td><td class="num">' + E(DN.rp(o.total)) + (o.shippingPending ? '<br><small class="muted">+ ongkir</small>' : "") + '</td>' +
          '<td>' + DN.payPill(o.payStatus) + '</td><td>' + DN.statusPill(o.status) + '</td>' +
          '<td><button class="btn btn-ghost btn-sm" data-a="order" data-id="' + E(o.no) + '">Detail</button></td></tr>';
      }).join("") + '</tbody></table></div>';
  }
  function kanbanView(list) {
    var cols = ["waiting", "confirmed", "cooking", "ready", "done", "rejected"];
    return '<div class="kanban">' + cols.map(function (s) {
      var items = list.filter(function (o) { return s === "rejected" ? (o.status === "rejected" || o.status === "cancelled") : o.status === s; });
      return '<section class="kcol" aria-label="' + E(DN.STATUS_LABEL[s]) + '"><h3><span>' + (s === "rejected" ? "Ditolak / batal" : E(DN.STATUS_LABEL[s])) + '</span><span class="tabnum">' + items.length + '</span></h3>' +
        items.map(function (o) {
          return '<button class="kcard" data-a="order" data-id="' + E(o.no) + '"><strong>' + E(o.no) + '</strong><small>' + E(o.customer.name) + ' · ' + E(o.schedule.time) + '</small><div style="margin-top:8px;display:flex;justify-content:space-between;gap:6px;align-items:center"><span class="tabnum">' + E(DN.rp(o.total)) + '</span>' + DN.payPill(o.payStatus) + '</div></button>';
        }).join("") + '</section>';
    }).join("") + '</div>';
  }
  DN.adminSections.pesanan = function () {
    var f = ADM.f, list = filteredOrders();
    var opts = function (arr, cur) { return arr.map(function (x) { return '<option value="' + x[0] + '"' + (cur === x[0] ? " selected" : "") + '>' + x[1] + '</option>'; }).join(""); };
    var statusOpts = [["all", "Semua status"]].concat(DN.STATUS_ORDER.map(function (s) { return [s, DN.STATUS_LABEL[s]]; }));
    var payOpts = [["all", "Semua pembayaran"]].concat(Object.keys(DN.PAY_LABEL).map(function (p) { return [p, DN.PAY_LABEL[p]]; }));
    return '<div class="admin-top"><div><h1>Pesanan</h1><p>' + list.length + ' pesanan sesuai filter. Pesanan tersimpan di perangkat ini.</p></div>' +
      '<div class="actions"><div class="seg" role="group" aria-label="Tampilan"><button data-a="view" data-v="table" aria-pressed="' + (ADM.view === "table") + '">Tabel</button><button data-a="view" data-v="kanban" aria-pressed="' + (ADM.view === "kanban") + '">Kanban</button></div>' +
      '<button class="btn btn-primary btn-sm" data-a="manual">+ Pesanan manual</button></div></div>' +
      '<div class="toolbar admin-tb"><label class="sr-only" for="f-q">Cari pesanan</label><input id="f-q" type="search" placeholder="Cari nomor, nama, atau WhatsApp" value="' + E(f.q) + '" data-f="q">' +
      '<label class="sr-only" for="f-day">Tanggal</label><select id="f-day" data-f="day">' + opts([["today", "Hari ini"], ["week", "7 hari"], ["all", "Semua tanggal"]], f.day) + '</select>' +
      '<label class="sr-only" for="f-status">Status</label><select id="f-status" data-f="status">' + opts(statusOpts, f.status) + '</select>' +
      '<label class="sr-only" for="f-pay">Pembayaran</label><select id="f-pay" data-f="pay">' + opts(payOpts, f.pay) + '</select>' +
      '<label class="sr-only" for="f-type">Jenis</label><select id="f-type" data-f="type">' + opts([["all", "Antar & ambil"], ["delivery", "Antar"], ["pickup", "Ambil"]], f.type) + '</select></div>' +
      (ADM.view === "kanban" ? kanbanView(list) : ordersTable(list));
  };

  function orderDetailHtml(o) {
    var acts = (NEXT[o.status] || []).map(function (a) {
      return '<button class="btn ' + a[2] + ' btn-sm" data-a="ostatus" data-no="' + E(o.no) + '" data-st="' + a[0] + '">' + a[1] + '</button>';
    }).join("");
    var pay = o.payStatus === "paid"
      ? '<button class="btn btn-ghost btn-sm" data-a="opay" data-no="' + E(o.no) + '" data-pay="unpaid">Tandai belum lunas</button>'
      : '<button class="btn btn-wa btn-sm" data-a="opay" data-no="' + E(o.no) + '" data-pay="paid">Tandai lunas (verifikasi manual)</button>';
    var items = o.items.map(function (l) {
      var opt = DN.optText(l.options);
      return '<tr><td>' + l.qty + '× ' + E(l.name) + (opt ? '<br><small class="muted">' + E(opt) + '</small>' : "") + (l.note ? '<br><small class="muted">Catatan: ' + E(l.note) + '</small>' : "") + '</td><td class="num">' + E(DN.rp(l.lineTotal)) + '</td></tr>';
    }).join("");
    var tl = o.timeline.slice().reverse().map(function (t) {
      return '<li class="done"><strong>' + E(DN.STATUS_LABEL[t.status] || t.status) + '</strong><small>' + E(DN.fmtStamp(t.at)) + (t.note ? " · " + E(t.note) : "") + '</small></li>';
    }).join("");
    return '<div class="order-meta"><div><small>Nomor</small><strong>' + E(o.no) + '</strong></div><div><small>Kode lacak</small><strong>' + E(o.code) + '</strong></div><div><small>Jadwal</small><strong>' + E(DN.fmtDate(o.schedule.date)) + ' · ' + E(o.schedule.time) + '</strong></div>' +
      '<div><small>Jenis</small><strong>' + (o.type === "delivery" ? "Pesan antar" : "Ambil di tempat") + '</strong></div><div><small>Pembayaran</small>' + DN.payPill(o.payStatus) + '</div><div><small>Status</small>' + DN.statusPill(o.status) + '</div></div>' +
      '<div class="grid-2" style="grid-template-columns:1fr 1fr;gap:18px"><div>' +
      '<h3 style="font-size:1rem;margin:0 0 6px">Pemesan</h3><p style="margin:0">' + E(o.customer.name) + '<br><a href="https://wa.me/' + E(waPhone(o.customer.phone)) + '" target="_blank" rel="noopener">' + E(o.customer.phone) + ' (WhatsApp)</a>' +
      (o.accountId ? '<br><small class="muted">Dipesan dari akun pembeli</small>' : '<br><small class="muted">Tanpa akun pembeli</small>') +
      (o.type === "delivery" ? '<br><span class="muted">' + E(o.customer.address || "Alamat belum diisi") + '</span>' + (o.customer.addressNote ? '<br><span class="muted">Patokan: ' + E(o.customer.addressNote) + '</span>' : "") : "") + '</p>' +
      (o.note ? '<p class="note-box" style="margin-top:10px">' + E(o.note) + '</p>' : "") +
      (o.proof ? '<details class="proof-view" open><summary>Bukti pembayaran' + (o.proofAt ? " · " + E(DN.fmtStamp(o.proofAt)) : "") + '</summary><img src="' + E(o.proof) + '" alt="Bukti pembayaran ' + E(o.no) + '"><a class="btn btn-ghost btn-sm" href="' + E(o.proof) + '" download="bukti-' + E(o.no) + '.jpg">Unduh bukti</a></details>' : '<p class="muted" style="font-size:.9rem;margin:8px 0 0">Belum ada bukti pembayaran.</p>') +
      '</div><div><h3 style="font-size:1rem;margin:0 0 6px">Riwayat</h3><ol class="timeline" style="margin-top:6px">' + tl + '</ol></div></div>' +
      '<h3 style="font-size:1rem;margin:16px 0 6px">Item</h3><table style="width:100%;border-collapse:collapse;font-size:.93rem">' + items + '</table>' +
      '<div class="summary" style="position:static;box-shadow:none;margin-top:12px;padding:14px"><dl style="margin:0"><dt>Subtotal</dt><dd>' + E(DN.rp(o.subtotal)) + '</dd><dt>Diskon</dt><dd>' + (o.discount ? "− " + E(DN.rp(o.discount)) : "—") + '</dd><dt>Ongkir</dt><dd>' + (o.type !== "delivery" ? "—" : o.shippingPending ? "Dikonfirmasi WA" : E(DN.rp(o.shipping))) + '</dd><div class="total"><span>Total</span><span>' + E(DN.rp(o.total)) + '</span></div></dl></div>' +
      '<div class="inline-field" style="margin-top:14px"><label for="ord-note">Catatan atau alasan (wajib untuk tolak atau batalkan)</label><input id="ord-note" maxlength="160"></div>' +
      '<div class="actions" style="margin-top:14px">' + acts + pay + '<button class="btn btn-ghost btn-sm" data-go="struk" data-no="' + E(o.no) + '">Buka struk</button></div>';
  }
  DN.openOrder = function (no) {
    var o = DN.data.orders.find(function (x) { return x.no === no; });
    if (!o) return;
    DN.openModal("Pesanan " + o.no, orderDetailHtml(o), true);
  };
  DN.setPay = function (no, pay) {
    var o = DN.data.orders.find(function (x) { return x.no === no; });
    if (!o) return;
    o.payStatus = pay === "paid" ? "paid" : "unpaid";
    o.timeline.push({ at: new Date().toISOString(), status: o.status, note: "Pembayaran: " + DN.PAY_LABEL[o.payStatus] });
    DN.log("Pembayaran " + DN.PAY_LABEL[o.payStatus], o.no); DN.save();
    DN.toast("Pembayaran diperbarui");
    DN.openOrder(no); DN.repaintAdmin();
  };
  DN.moveOrder = function (no, st, note) {
    if ((st === "rejected" || st === "cancelled") && !note) return DN.toast("Isi alasan untuk menolak atau membatalkan.", "err");
    DN.setOrderStatus(no, st, note || "");
    DN.toast("Status: " + DN.STATUS_LABEL[st]);
    if (document.getElementById("modal") && !document.getElementById("modal").hidden) DN.openOrder(no);
    DN.repaintAdmin();
  };

  /* ---------- manual order (from WhatsApp or phone) ---------- */
  DN.openManualOrder = function () {
    var s = DN.data.settings, t = DN.todayKey();
    var items = DN.data.products.filter(function (p) { return p.active && p.price != null; }).map(function (p) {
      return '<label><span>' + E(p.name) + ' <small class="muted tabnum">' + E(DN.rp(p.price)) + '</small></span><input type="number" min="0" max="99" value="0" data-mq="' + E(p.id) + '" aria-label="Jumlah ' + E(p.name) + '"></label>';
    }).join("");
    var pays = Object.keys(s.payments).filter(function (k) { return s.payments[k].on; }).map(function (k) { return '<option value="' + k + '">' + E(s.payments[k].label) + '</option>'; }).join("");
    DN.openModal("Pesanan manual", '<form id="manual-form" class="form" novalidate>' +
      '<p class="muted" style="margin:0">Catat pesanan yang masuk lewat WhatsApp atau telepon. Stok dan jadwal dicek seperti pesanan website.</p>' +
      '<div class="form-row two"><div class="inline-field"><label for="m-name">Nama</label><input id="m-name" required></div><div class="inline-field"><label for="m-phone">WhatsApp</label><input id="m-phone" type="tel" required></div></div>' +
      '<div class="form-row"><div class="inline-field"><label for="m-type">Jenis</label><select id="m-type"><option value="pickup">Ambil</option><option value="delivery">Antar</option></select></div>' +
      '<div class="inline-field"><label for="m-date">Tanggal</label><input id="m-date" type="date" value="' + t + '" min="' + t + '"></div>' +
      '<div class="inline-field"><label for="m-time">Jam</label><select id="m-time">' + DN.slotsFor(t).map(function (x) { return '<option value="' + x.time + '"' + (x.disabled ? " disabled" : "") + '>' + x.time + (x.disabled ? " (" + x.reason + ")" : "") + '</option>'; }).join("") + '</select></div>' +
      '<div class="inline-field"><label for="m-pay">Pembayaran</label><select id="m-pay">' + pays + '</select></div></div>' +
      '<div class="inline-field"><label for="m-addr">Alamat (untuk antar)</label><input id="m-addr"></div>' +
      '<div class="inline-field"><span class="label" style="font-size:.82rem;font-weight:600">Item dan jumlah</span><div class="check-list" style="margin-top:6px">' + items + '</div></div>' +
      '<div class="inline-field"><label for="m-note">Catatan</label><input id="m-note" maxlength="200"></div>' +
      '<div id="m-err" class="form-error hidden" role="alert"></div><button class="btn btn-primary" type="submit">Simpan pesanan</button></form>');
    var form = document.getElementById("manual-form");
    document.getElementById("m-date").addEventListener("change", function (e) {
      var sel = document.getElementById("m-time");
      sel.innerHTML = DN.slotsFor(e.target.value).map(function (x) { return '<option value="' + x.time + '"' + (x.disabled ? " disabled" : "") + '>' + x.time + (x.disabled ? " (" + x.reason + ")" : "") + '</option>'; }).join("");
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("m-err");
      var lines = [];
      form.querySelectorAll("[data-mq]").forEach(function (inp) {
        var q = Math.floor(Number(inp.value) || 0);
        if (q > 0) { var p = DN.product(inp.getAttribute("data-mq")); lines.push({ productId: p.id, product: p, name: p.name, price: p.price, qty: q, options: {}, note: "", lineTotal: p.price * q, ok: true }); }
      });
      try {
        if (!lines.length) throw new Error("Isi jumlah minimal satu item.");
        var o = DN.createOrder({ name: document.getElementById("m-name").value, phone: document.getElementById("m-phone").value,
          type: document.getElementById("m-type").value, address: document.getElementById("m-addr").value, date: document.getElementById("m-date").value,
          time: document.getElementById("m-time").value, pay: document.getElementById("m-pay").value, note: document.getElementById("m-note").value }, lines);
        o.origin = "manual"; DN.save();
        DN.toast("Pesanan " + o.no + " disimpan");
        DN.closeModal(); DN.repaintAdmin();
      } catch (ex) { err.textContent = ex.message; err.classList.remove("hidden"); }
    });
  };

  /* ---------- kitchen ---------- */
  DN.adminSections.dapur = function () {
    var now = DN.nowParts().min;
    var list = DN.data.orders.filter(function (o) { return o.status === "confirmed" || o.status === "cooking" || o.status === "ready"; })
      .sort(function (a, b) { return (a.schedule.date + a.schedule.time).localeCompare(b.schedule.date + b.schedule.time); });
    var NEXTK = { confirmed: ["cooking", "Mulai disiapkan", "btn-primary"], cooking: ["ready", "Siap", "btn-paprika"], ready: ["done", "Selesaikan", "btn-primary"] };
    return '<div class="admin-top"><div><h1>Dapur</h1><p>Pesanan yang sudah dikonfirmasi, diurutkan dari jadwal terdekat. Data pemesan tidak ditampilkan.</p></div></div>' +
      (list.length ? '<div class="kitchen">' + list.map(function (o) {
        var late = o.status !== "ready" && o.schedule.date === DN.todayKey() && DN.toMin(o.schedule.time) <= now;
        var n = NEXTK[o.status];
        return '<article class="ticket ' + (late ? "late" : "") + ' ' + o.status + '"><div class="head"><span class="big tabnum">' + E(o.schedule.time) + '</span><span>' + (late ? '<span class="late-tag">Terlambat</span> ' : "") + DN.statusPill(o.status) + '</span></div>' +
          '<div class="tabnum"><strong>' + E(o.no) + '</strong> · ' + (o.type === "delivery" ? "Antar" : "Ambil") + '</div>' +
          '<ul>' + o.items.map(function (l) { var opt = DN.optText(l.options); return '<li><strong>' + l.qty + '×</strong> ' + E(l.name) + (opt ? ' <span class="muted">(' + E(opt) + ')</span>' : "") + (l.note ? '<br><small class="muted">Catatan: ' + E(l.note) + '</small>' : "") + '</li>'; }).join("") + '</ul>' +
          (n ? '<div class="actions"><button class="btn ' + n[2] + ' btn-sm" data-a="kitchen" data-no="' + E(o.no) + '" data-st="' + n[0] + '">' + n[1] + '</button></div>' : "") + '</article>';
      }).join("") + '</div>' : '<div class="empty"><h3>Belum ada pesanan untuk dapur</h3><p>Pesanan yang sudah dikonfirmasi akan muncul di sini.</p><button class="btn btn-ghost" data-a="sec" data-sec="pesanan">Lihat pesanan</button></div>');
  };

  /* ---------- events ---------- */
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-a]");
    if (!el) return;
    var a = el.getAttribute("data-a");
    if (a === "sec") { ADM.section = el.getAttribute("data-sec"); paintSection(); return; }
    if (a === "logout") { DN.logout(); DN.toast("Kamu sudah keluar"); DN.navigate("beranda"); return; }
    if (a === "order") { DN.openOrder(el.getAttribute("data-id")); return; }
    if (a === "ostatus") { var note = (document.getElementById("ord-note") || { value: "" }).value.trim(); DN.moveOrder(el.dataset.no, el.dataset.st, note); return; }
    if (a === "kitchen") { DN.moveOrder(el.dataset.no, el.dataset.st, ""); return; }
    if (a === "opay") { DN.setPay(el.dataset.no, el.dataset.pay); return; }
    if (a === "manual") { DN.openManualOrder(); return; }
    if (a === "view") { ADM.view = el.dataset.v; paintSection(); return; }
    if (a === "demo-remove") { DN.removeDemo(); DN.toast("Data demo dihapus"); paintSection(); return; }
  });
  document.addEventListener("change", function (e) {
    var f = e.target.getAttribute && e.target.getAttribute("data-f");
    if (!f) return;
    ADM.f[f] = e.target.value; paintSection();
  });
  document.addEventListener("input", function (e) {
    var f = e.target.getAttribute && e.target.getAttribute("data-f");
    if (f !== "q") return;
    ADM.f.q = e.target.value;
    var pos = e.target.selectionStart;
    paintSection();
    var again = document.getElementById("f-q");
    if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (x) {} }
  });
})();
