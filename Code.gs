/**
 * ZettBOT Apps Script Assistant - Backend Controller & API (Revisi)
 * SMAN 1 Banjar - System Pendataan Alumni
 */

var SHEET_NAME = 'Data_Alumni';

function doGet() {
  return HtmlService.createTemplateFromFile('index')
    .evaluate()
    .setTitle('Pendataan Alumni SMAN 1 Banjar')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Ambil spreadsheet aktif (script HARUS bound ke Spreadsheet, kalau tidak hasilnya null)
function getSS_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Script tidak terhubung ke Spreadsheet. Buat script lewat menu Extensions > Apps Script dari Google Sheets.');
  return ss;
}

// Ambil baris data (tanpa header) sebagai string tampilan
function getRows_() {
  var sheet = getSS_().getSheetByName(SHEET_NAME);
  if (!sheet) return [];
  var data = sheet.getDataRange().getDisplayValues();
  if (data.length <= 1) return [];
  return data.slice(1).filter(function(r) {
    return String(r[0]).trim() !== '' || String(r[2]).trim() !== ''; // buang baris kosong
  });
}

function getSpreadsheetUrl() {
  try {
    return SpreadsheetApp.getActiveSpreadsheet().getUrl();
  } catch (err) {
    return null;
  }
}

// Data statistik Dashboard
function getDashboardStats() {
  try {
    var sheet = getSS_().getSheetByName(SHEET_NAME);
    if (!sheet) {
      return { total: 0, byYear: {}, byStatus: {} };
    }

    var lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return { total: 0, byYear: {}, byStatus: {} };
    }

    // Baca sekali dalam satu rentang A:H; getValues() lebih ringan
    // daripada getDataRange().getDisplayValues() untuk agregasi statistik.
    var values = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
    var total = 0;
    var byYear = {};
    var byStatus = {};

    for (var i = 0; i < values.length; i++) {
      var row = values[i];

      // Samakan kriteria baris valid dengan getRows_(): ID (kolom A)
      // atau Nama Siswa (kolom C) harus terisi.
      var id = String(row[0] == null ? '' : row[0]).trim();
      var nama = String(row[2] == null ? '' : row[2]).trim();
      if (!id && !nama) continue;

      total++;
      var tahun = String(row[3] == null ? '' : row[3]).trim() || 'Lainnya';
      var status = String(row[7] == null ? '' : row[7]).trim() || 'Lainnya';
      byYear[tahun] = (byYear[tahun] || 0) + 1;
      byStatus[status] = (byStatus[status] || 0) + 1;
    }

    return { total: total, byYear: byYear, byStatus: byStatus };
  } catch (err) {
    throw new Error('Gagal mengambil data statistik: ' + err.message);
  }
}

// Filter, Search, dan Server-Side Pagination
function getAlumniPaginated(params) {
  try {
    params = params || {};
    var limit = Math.min(Math.max(parseInt(params.limit, 10) || 10, 1), 100);
    var page = Math.max(parseInt(params.page, 10) || 1, 1);
    var search = String(params.search || '').toLowerCase().trim();
    var filterTahun = String(params.filterTahun || '').trim();

    var rows = getRows_();

    var filtered = rows.filter(function(row) {
      var matchSearch = search === '' || [0, 2, 4, 5, 7, 8].some(function(i) {
        return String(row[i]).toLowerCase().indexOf(search) > -1;
      });
      var matchTahun = filterTahun === '' || String(row[3]).trim() === filterTahun;
      return matchSearch && matchTahun;
    });

    // Data terbaru di atas
    filtered.reverse();

    var totalRecords = filtered.length;
    var totalPages = Math.ceil(totalRecords / limit) || 1;
    if (page > totalPages) page = totalPages;
    var start = (page - 1) * limit;

    return {
      data: filtered.slice(start, start + limit),
      totalPages: totalPages,
      totalRecords: totalRecords,
      currentPage: page
    };
  } catch (err) {
    throw new Error('Gagal memproses data alumni: ' + err.message);
  }
}

// Generate ID sekuensial (ALMN-0001, ...)
function generateNextId(sheet) {
  var data = sheet.getDataRange().getDisplayValues();
  var maxId = 0;
  for (var i = 1; i < data.length; i++) {
    var idStr = String(data[i][0]);
    if (idStr.indexOf('ALMN-') === 0) {
      var num = parseInt(idStr.replace('ALMN-', ''), 10);
      if (!isNaN(num) && num > maxId) maxId = num;
    }
  }
  return 'ALMN-' + ('0000' + (maxId + 1)).slice(-4);
}

// CRUD: Simpan Alumni Baru
function saveAlumni(formData) {
  var lock = LockService.getScriptLock();
  try {
    formData = formData || {};
    var nama = String(formData.namaSiswa || '').trim();
    var tahun = String(formData.tahunTamat || '').trim();
    var status = String(formData.statusKerja || '').trim();

    // Validasi sisi server
    if (!nama) return { success: false, message: 'Nama siswa wajib diisi.' };
    if (!/^\d{4}$/.test(tahun) || +tahun < 1950 || +tahun > 2100) {
      return { success: false, message: 'Tahun tamat tidak valid.' };
    }
    var allowed = ['Kuliah', 'Bekerja', 'Kuliah & Bekerja', 'Mencari Kerja / Wirausaha'];
    if (allowed.indexOf(status) === -1) return { success: false, message: 'Status kegiatan tidak valid.' };

    // Cegah ID ganda saat dua orang submit bersamaan
    if (!lock.tryLock(20000)) {
      return { success: false, message: 'Server sedang sibuk, silakan coba lagi.' };
    }

    var ss = getSS_();
    var sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      initSheet_(false); // tanpa data dummy
      sheet = ss.getSheetByName(SHEET_NAME);
    }

    var newId = generateNextId(sheet);
    var timestamp = Utilities.formatDate(new Date(), 'Asia/Makassar', 'dd/MM/yyyy HH:mm:ss');

    var newRow = [
      newId,
      timestamp,
      nama,
      tahun,
      String(formData.perguruanTinggi || '-').trim() || '-',
      String(formData.jurusan || '-').trim() || '-',
      String(formData.jenjangPendidikan || '-').trim() || '-',
      status,
      String(formData.instansiBekerja || '-').trim() || '-'
    ];

    // Format teks (@): mencegah timestamp/tahun diubah otomatis dan mencegah formula injection (=, +, -, @)
    var rowIdx = sheet.getLastRow() + 1;
    var range = sheet.getRange(rowIdx, 1, 1, newRow.length);
    range.setNumberFormat('@');
    range.setValues([newRow]);
    SpreadsheetApp.flush();

    return { success: true, message: 'Data alumni berhasil disimpan!', insertedData: newRow };
  } catch (err) {
    return { success: false, message: 'Gagal menyimpan data: ' + err.message };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

// Data untuk Export (Excel / PDF)
function getExportData(tahunTamat) {
  try {
    var rows = getRows_();
    var filter = String(tahunTamat || '').trim();
    if (filter && filter !== 'ALL') {
      rows = rows.filter(function(row) { return String(row[3]).trim() === filter; });
    }
    return rows;
  } catch (err) {
    throw new Error('Gagal mengeksport data: ' + err.message);
  }
}

/**
 * ZettBOT Apps Script Assistant - Safe Database Setup & Migration (Revisi)
 * SMAN 1 Banjar - System Pendataan Alumni
 *
 * Jalankan setupDatabase() manual dari editor bila ingin membuat sheet + data contoh.
 */

function setupDatabase() {
  initSheet_(true);
}

// seedSample = true -> isi 5 data contoh bila sheet masih kosong
function initSheet_(seedSample) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Script tidak terhubung ke Spreadsheet.');
  var sheetName = 'Data_Alumni';
  var sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);

  var headers = [
    'ID_Alumni', 'Timestamp', 'Nama_Siswa', 'Tahun_Tamat', 'Perguruan_Tinggi',
    'Jurusan', 'Jenjang_Pendidikan', 'Status_Kerja', 'Instansi_Bekerja'
  ];

  // Header diperbarui tanpa menyentuh data di bawahnya
  sheet.getRange(1, 1, 1, headers.length).setValues([headers])
    .setFontWeight('bold').setBackground('#E2E8F0');
  sheet.setFrozenRows(1);

  if (seedSample && sheet.getLastRow() <= 1) {
    var sampleData = [
      ['ALMN-0001', '25/10/2026 08:30:00', 'I Putu Gede Arta', '2022', 'Universitas Udayana', 'Teknik Informatika', 'S1', 'Kuliah', '-'],
      ['ALMN-0002', '25/10/2026 09:15:20', 'Ni Kadek Ayu Lestari', '2021', 'Universitas Gadjah Mada', 'Kedokteran', 'S1', 'Kuliah', '-'],
      ['ALMN-0003', '25/10/2026 10:00:11', 'Wayang Budi Santosa', '2020', 'ITS', 'Sistem Informasi', 'S1', 'Bekerja', 'PT Telkom Indonesia'],
      ['ALMN-0004', '25/10/2026 11:20:45', 'Made Agus Prasetya', '2022', 'Institut Teknologi Bandung', 'Teknik Sipil', 'S1', 'Kuliah & Bekerja', 'Freelance Tech'],
      ['ALMN-0005', '26/10/2026 14:10:00', 'Ketut Sari Dewi', '2019', 'Universitas Pendidikan Ganesha', 'Pendidikan Bahasa Inggris', 'S1', 'Bekerja', 'SMA Negeri 1 Banjar']
    ];
    var r = sheet.getRange(2, 1, sampleData.length, headers.length);
    r.setNumberFormat('@');
    r.setValues(sampleData);
  }

  SpreadsheetApp.flush();
}

/**
 * API endpoint untuk Vercel.
 * Simpan API_SHARED_SECRET pada Apps Script > Project Settings > Script Properties.
 */
function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var expected = PropertiesService.getScriptProperties().getProperty('API_SHARED_SECRET');
    var supplied = String(body.secret || '');
    if (!expected || supplied !== expected) {
      return jsonOutput_({ success: false, error: 'Unauthorized: API secret tidak cocok.' });
    }

    var allowed = {
      getDashboardStats: true,
      getAlumniPaginated: true,
      saveAlumni: true,
      getExportData: true,
      getSpreadsheetUrl: true
    };
    var action = String(body.action || '');
    if (!allowed[action] || typeof this[action] !== 'function') {
      return jsonOutput_({ success: false, error: 'Aksi API tidak diizinkan.' });
    }

    var args = Array.isArray(body.args) ? body.args : [];
    var handlers = {
      getDashboardStats: getDashboardStats,
      getAlumniPaginated: getAlumniPaginated,
      saveAlumni: saveAlumni,
      getExportData: getExportData,
      getSpreadsheetUrl: getSpreadsheetUrl
    };
    var result = handlers[action].apply(null, args);
    return jsonOutput_({ success: true, data: result });
  } catch (err) {
    return jsonOutput_({ success: false, error: err && err.message ? err.message : String(err) });
  }
}

function jsonOutput_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
