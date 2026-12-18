/* Google Sheet sebagai penerima pesanan dari website (sisi Sheet ada di sheet/Code.gs).
   - Pembeli: pesanan baru dikirim ke Sheet. Kalau internet putus, dikirim ulang nanti.
   - Owner: panel mengambil pesanan baru dari Sheet setiap 20 detik selama panel terbuka, lalu memunculkan notifikasi.
   - Owner: perubahan status di panel dikirim balik ke Sheet.
   Alamat Sheet ada di js/data.js (DN_CONFIG.sheetUrl). Kunci owner hanya tersimpan di perangkat owner. */
(function () {
  var DN = window.DN, E = DN.esc;
  var KEY_STORE = "dn_sheet_key_v1", OUT_STORE = "dn_outbox_v1", SINCE_STORE = "dn_sheet_since_v1";
  var POLL_MS = 20000, TIMEOUT_MS = 15000;
  var busy = false, pending = [];

  function url() { return (window.DN_CONFIG && window.DN_CONFIG.sheetUrl) || ""; }
  function configured() { return /^https:\/\/script\.google\.com\//.test(url()); }
  function lsGet(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* penyimpanan tidak tersedia */ } }
  function ownerKey() { return lsGet(KEY_STORE); }

  /* Satu permintaan ke Sheet. Balasan harus JSON dengan ok: true. Jika ok: false, err.server ditandai. */
  function request(start) {
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS) : null;
    return start(ctrl ? ctrl.signal : undefined).then(function (r) { return r.text(); }).then(function (txt) {
      if (timer) clearTimeout(timer);
      var data = JSON.parse(txt);
      if (!data || !data.ok) { var err = new Error((data && data.error) || "Balasan tidak dikenali."); err.server = true; throw err; }
      return data;
    }, function (err) { if (timer) clearTimeout(timer); throw err; });
  }
  function post(body) {
    return request(function (signal) {
      return fetch(url(), { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body), signal: signal });
    });
  }
  function get(params) {
    var q = Object.keys(params).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]); }).join("&");
    return request(function (signal) { return fetch(url() + "?" + q, { signal: signal }); });
  }

  /* Antrean kirim ulang: hanya untuk kegagalan jaringan. Penolakan dari Sheet tidak diulang. */
  function outbox() { try { return JSON.parse(lsGet(OUT_STORE) || "[]"); } catch (e) { return []; } }
  function saveOutbox(list) { lsSet(OUT_STORE, list.length ? JSON.stringify(list) : null); }
  function enqueue(body) { var list = outbox(); list.push(body); saveOutbox(list); }

  DN.sheet = {
    configured: configured,

    /* Pesanan baru dari checkout. Hasil: true = terkirim, "queued" = disimpan dan dikirim ulang nanti,
       "failed" = ditolak Sheet, null = Sheet belum disambungkan. */
    sendOrder: function (order) {
      if (!configured()) return Promise.resolve(null);
      var body = { action: "order", order: order };
      return post(body).then(function () { return true; }, function (err) {
        if (!err.server) { enqueue(body); return "queued"; }
        return "failed";
      });
    },

    /* Kirim ulang pesanan dan status yang sempat tertunda. Mengembalikan jumlah yang berhasil terkirim. */
    flushOutbox: function () {
      var list = outbox();
      if (!configured() || !list.length) return Promise.resolve(0);
      var sent = 0;
      return list.reduce(function (chain, body) {
        return chain.then(function (left) {
          return post(body).then(function () { sent++; return left; }, function (err) {
            return err.server ? left : left.concat([body]);
          });
        });
      }, Promise.resolve([])).then(function (left) { saveOutbox(left); return sent; });
    },

    /* Status diubah di panel: kirim ke Sheet. Kalau internet putus, dikirim ulang nanti. */
    pushStatus: function (no, status) {
      var key = ownerKey();
      if (!configured() || !key) return;
      var body = { action: "status", key: key, no: no, status: status };
      post(body).catch(function (err) { if (!err.server) enqueue(body); });
    },

    /* Ambil pesanan yang belum ada di perangkat owner. Mengembalikan daftar pesanan baru. */
    pull: function () {
      var key = ownerKey();
      if (!configured() || !key || !DN.ownerSession()) return Promise.resolve([]);
      return get({ action: "list", key: key, since: lsGet(SINCE_STORE) }).then(function (r) {
        var added = [];
        (r.orders || []).forEach(function (row) {
          var o = row.order;
          if (!o || !o.no || DN.data.orders.some(function (x) { return x.no === o.no; })) return;
          o.fromSheet = true;
          DN.data.orders.unshift(o);
          added.push(o);
        });
        if (added.length) { DN.log("Pesanan masuk dari website", added.length + " pesanan baru"); DN.save(); }
        if (r.now) lsSet(SINCE_STORE, r.now);
        return added;
      });
    },

    /* Bagian pengaturan di panel: alamat Sheet, kunci owner, cek koneksi, dan izin notifikasi. */
    settingsHtml: function () {
      return '<section class="panel form" style="margin-top:16px"><h3>Google Sheet dan notifikasi</h3>' +
        '<p class="muted" style="margin:0;font-size:.9rem">Pesanan dari website masuk ke Google Sheet. Panel ini mengambil pesanan baru dan memunculkan notifikasi selama panel terbuka.</p>' +
        '<p class="muted" style="margin:0;font-size:.9rem">' + (configured() ? "Alamat Google Sheet sudah diisi." : "Alamat Google Sheet belum diisi di js/data.js (DN_CONFIG.sheetUrl), jadi pesanan belum dikirim ke Sheet.") + '</p>' +
        '<div class="inline-field"><label for="sh-key">Kunci owner (sama dengan OWNER_KEY di Apps Script)</label><input id="sh-key" type="password" autocomplete="off" value="' + E(ownerKey()) + '"><span class="hint">Hanya tersimpan di perangkat ini. Pembeli tidak memerlukannya.</span></div>' +
        '<div class="actions"><button type="button" class="btn btn-ghost btn-sm" id="sh-save">Simpan kunci</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="sh-test">Cek koneksi</button>' +
        ('Notification' in window ? '<button type="button" class="btn btn-ghost btn-sm" id="sh-notif">Aktifkan notifikasi browser</button>' : '') + '</div>' +
        '<p class="muted" style="margin:0;font-size:.9rem" id="sh-msg" aria-live="polite"></p>' +
        '<p class="muted" style="margin:0;font-size:.9rem" id="sh-live" aria-live="polite"></p></section>';
    },

    bindSettings: function () {
      var save = document.getElementById("sh-save");
      if (!save) return;
      var say = function (id, t) { var el = document.getElementById(id); if (el) el.textContent = t; };
      save.addEventListener("click", function () {
        var v = document.getElementById("sh-key").value.trim();
        lsSet(KEY_STORE, v || null);
        say("sh-msg", v ? "Kunci disimpan di perangkat ini." : "Kunci dihapus dari perangkat ini.");
      });
      document.getElementById("sh-test").addEventListener("click", function () {
        if (!configured()) return say("sh-msg", "Alamat Google Sheet belum diisi.");
        var key = document.getElementById("sh-key").value.trim();
        if (!key) return say("sh-msg", "Isi kunci owner dulu.");
        say("sh-msg", "Mengecek koneksi...");
        get({ action: "ping", key: key }).then(function () {
          say("sh-msg", "Terhubung ke Google Sheet.");
        }, function (err) {
          say("sh-msg", "Belum terhubung: " + (err && err.server ? err.message : "periksa alamat Sheet dan kunci owner."));
        });
      });
      var nb = document.getElementById("sh-notif");
      if (nb) nb.addEventListener("click", function () {
        Notification.requestPermission().then(function (p) {
          say("sh-msg", p === "granted" ? "Notifikasi aktif untuk browser ini." : "Notifikasi belum diizinkan oleh browser.");
        });
      });
    }
  };

  /* ---------- notifikasi di panel ---------- */
  function setLive(text) { var el = document.getElementById("sh-live"); if (el) el.textContent = text; }
  function panelOpen() { return DN.ownerSession() && !!document.querySelector(".admin") && document.visibilityState !== "hidden"; }
  function banner() {
    var el = document.getElementById("dn-new-order");
    if (el) return el;
    el = document.createElement("div");
    el.id = "dn-new-order"; el.hidden = true; el.setAttribute("role", "status");
    el.innerHTML = '<div class="dn-new-text"></div><div class="dn-new-actions">' +
      '<button type="button" class="btn btn-primary btn-sm" data-dn-open>Lihat pesanan</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-dn-close>Tutup</button></div>';
    el.addEventListener("click", function (e) {
      if (e.target.hasAttribute("data-dn-open") && pending.length) {
        var no = pending[0].no; pending = []; syncBanner(); DN.openOrder(no);
      }
      if (e.target.hasAttribute("data-dn-close")) { pending = []; syncBanner(); }
    });
    document.body.appendChild(el);
    return el;
  }
  /* Banner hanya tampil selama panel owner terbuka dan belum ditutup. */
  function syncBanner() {
    var el = banner();
    if (!panelOpen() || !pending.length) { el.hidden = true; return; }
    var first = pending[0];
    el.querySelector(".dn-new-text").innerHTML = pending.length === 1
      ? "<strong>Pesanan baru " + E(first.no) + "</strong><br>" + E(first.customer.name) + " · " + E(DN.rp(first.total))
      : "<strong>" + pending.length + " pesanan baru</strong><br>Terbaru: " + E(first.no) + " · " + E(first.customer.name);
    el.hidden = false;
  }
  function announce(list) {
    pending = list.concat(pending).slice(0, 20);
    syncBanner();
    var first = list[0];
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try { new Notification("Pesanan baru " + first.no, { body: first.customer.name + " · " + DN.rp(first.total), tag: first.no }); }
      catch (e) { /* notifikasi tidak tersedia di halaman ini */ }
    }
    if (DN.refreshAdminNav) DN.refreshAdminNav();
    if (["dashboard", "pesanan", "dapur"].indexOf(DN.ui.adm.section) >= 0) DN.repaintAdmin();
  }

  /* Pengambilan berkala. Hanya berjalan saat panel owner terbuka. */
  function tick() {
    syncBanner();
    if (!panelOpen() || busy || !configured() || !ownerKey()) return;
    busy = true;
    DN.sheet.flushOutbox().then(function () { return DN.sheet.pull(); }).then(function (added) {
      busy = false;
      setLive("");
      if (added.length) announce(added);
    }, function () {
      busy = false;
      setLive("Belum bisa mengambil pesanan. Periksa koneksi internet dan kunci owner.");
    });
  }

  setInterval(tick, POLL_MS);
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") tick(); });
  DN.sheet.flushOutbox();
})();
