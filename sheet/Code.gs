/**
 * Dapur Nyonya: penerima pesanan dari website, disimpan ke Google Sheet.
 *
 * CARA PASANG (sekali saja):
 * 1. Buat Google Sheet baru. Menu Extensions > Apps Script.
 * 2. Hapus isi default, tempel seluruh kode ini, lalu simpan (Save).
 * 3. Project Settings (ikon roda gigi) > Script properties > Add script property:
 *      Property: OWNER_KEY
 *      Value: kunci panjang yang hanya Anda ketahui (misalnya 24 karakter acak)
 * 4. Deploy > New deployment > pilih type Web app.
 *      Execute as: Me
 *      Who has access: Anyone
 *    Klik Deploy, izinkan akses, lalu salin "Web app URL" yang berakhiran /exec.
 * 5. Kirim URL itu ke pengembang untuk diisi di js/data.js (DN_CONFIG.sheetUrl).
 * 6. Di panel admin > Pengaturan > Google Sheet dan notifikasi, isi kunci yang sama dengan OWNER_KEY.
 *
 * Kalau kode ini diubah: Deploy > Manage deployments > Edit > New version > Deploy.
 */

var SHEET_NAME = "Pesanan";
var HEADERS = ["Diterima", "No pesanan", "Nama", "WhatsApp", "Jenis", "Tanggal", "Jam", "Total", "Status", "Data lengkap"];
var STATUS_TEXT = {
  waiting: "Menunggu konfirmasi", confirmed: "Dikonfirmasi", cooking: "Sedang disiapkan",
  ready: "Siap diambil / diantar", done: "Selesai", rejected: "Ditolak", cancelled: "Dibatalkan"
};
var COL_NO = 2, COL_STATUS = 9, COL_DATA = 10;

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function keyOk_(key) {
  var real = PropertiesService.getScriptProperties().getProperty("OWNER_KEY");
  return !!real && String(key || "") === real;
}

/* Nomor baris (dimulai dari 1) untuk nomor pesanan tertentu, atau -1 jika belum ada. */
function findRow_(sh, no) {
  var last = sh.getLastRow();
  if (last < 2) return -1;
  var nos = sh.getRange(2, COL_NO, last - 1, 1).getValues();
  for (var i = 0; i < nos.length; i++) {
    if (String(nos[i][0]) === String(no)) return i + 2;
  }
  return -1;
}

function clean_(text, max) {
  return String(text == null ? "" : text).slice(0, max);
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return reply_({ ok: false, error: "Data tidak valid." });
  }
  var sh = getSheet_();

  /* Pesanan baru dari website. Nomor yang sudah ada tidak dicatat dua kali. */
  if (body.action === "order") {
    var o = body.order || {};
    if (!o.no || !o.customer || !o.schedule || !o.items) return reply_({ ok: false, error: "Pesanan tidak lengkap." });
    if (findRow_(sh, o.no) > 0) return reply_({ ok: true, duplicate: true });
    sh.appendRow([
      new Date(), clean_(o.no, 30), clean_(o.customer.name, 60), clean_(o.customer.phone, 20),
      o.type === "delivery" ? "Pesan antar" : "Ambil di tempat",
      clean_(o.schedule.date, 10), clean_(o.schedule.time, 5),
      Number(o.total) || 0, STATUS_TEXT[o.status] || clean_(o.status, 30), JSON.stringify(o)
    ]);
    return reply_({ ok: true });
  }

  /* Perubahan status dari panel owner. Butuh kunci owner. */
  if (body.action === "status") {
    if (!keyOk_(body.key)) return reply_({ ok: false, error: "Kunci tidak cocok." });
    var row = findRow_(sh, body.no);
    if (row < 0) return reply_({ ok: false, error: "Pesanan tidak ditemukan." });
    sh.getRange(row, COL_STATUS).setValue(STATUS_TEXT[body.status] || clean_(body.status, 30));
    try {
      var data = JSON.parse(sh.getRange(row, COL_DATA).getValue());
      data.status = body.status;
      sh.getRange(row, COL_DATA).setValue(JSON.stringify(data));
    } catch (err) {
      /* Data lengkap tidak terbaca: kolom Status sudah diperbarui, jadi tidak perlu dihentikan. */
    }
    return reply_({ ok: true });
  }

  return reply_({ ok: false, error: "Aksi tidak dikenal." });
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (!keyOk_(p.key)) return reply_({ ok: false, error: "Kunci tidak cocok." });
  if (p.action === "ping") return reply_({ ok: true });

  if (p.action === "list") {
    /* Waktu dicatat sebelum membaca, supaya pesanan yang masuk saat membaca tidak terlewat. */
    var now = new Date().toISOString();
    var sh = getSheet_();
    var out = [];
    var last = sh.getLastRow();
    if (last >= 2) {
      sh.getRange(2, 1, last - 1, HEADERS.length).getValues().forEach(function (r) {
        var received = r[0] instanceof Date ? r[0].toISOString() : String(r[0]);
        if (p.since && received <= p.since) return;
        try {
          out.push({ receivedAt: received, order: JSON.parse(r[COL_DATA - 1]) });
        } catch (err) {
          /* Baris yang rusak dilewati. */
        }
      });
    }
    return reply_({ ok: true, now: now, orders: out });
  }

  return reply_({ ok: false, error: "Aksi tidak dikenal." });
}
