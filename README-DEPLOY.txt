PAKET VERCEL - SISTEM INFORMASI & PENDATAAN ALUMNI SMAN 1 BANJAR

ISI FOLDER
- index.html       Frontend asli dengan bridge Vercel
- api/alumni.js    Proxy Vercel ke Google Apps Script
- Code.gs          Backend Apps Script + endpoint doPost
- vercel.json      Konfigurasi fungsi Vercel
- .env.example     Contoh environment variables

ARSITEKTUR
Browser -> Vercel /api/alumni -> Google Apps Script Web App -> Google Spreadsheet
Database yang digunakan backend adalah Spreadsheet yang terikat (bound) ke project Apps Script.
Nama sheet: Data_Alumni.

PENTING: PERTAHANKAN DATABASE
1. Buka Google Spreadsheet khusus DATA ALUMNI yang benar.
2. Dari Spreadsheet tersebut buka Extensions > Apps Script.
3. Project Apps Script harus bound ke Spreadsheet Alumni tersebut.
4. Ganti/masukkan isi Code.gs dari paket ini ke project tersebut. Jika project sudah berisi fungsi lain yang diperlukan, backup dahulu dan jangan menimpa tanpa audit.
5. Pastikan sheet Data_Alumni yang sudah ada tetap dipertahankan. Jangan menjalankan setupDatabase() jika tidak ingin membuat 5 data contoh. Fungsi saveAlumni akan membuat sheet kosong dengan header jika sheet belum ada.
6. Di Apps Script > Project Settings > Script Properties, tambahkan:
   API_SHARED_SECRET = nilai rahasia acak panjang (minimal 32 karakter).
   Jangan masukkan secret ini ke frontend, GitHub, atau chat.
7. Deploy > New deployment > Web app:
   Execute as: Me
   Who has access: Anyone (jika kebijakan Google Workspace mengizinkan).
   Salin URL Web App yang berakhiran /exec.
8. Di Vercel > Project > Settings > Environment Variables, isi:
   GAS_WEB_APP_URL = URL /exec tadi
   API_SHARED_SECRET = nilai yang sama persis dengan Script Properties.
   Aktifkan untuk Production (dan Preview jika diperlukan).
9. Redeploy proyek Vercel setelah Environment Variables disimpan.

GITHUB
Upload seluruh isi folder ini ke root repository Alumni. Jangan upload folder pembungkus luarnya sebagai satu folder bertingkat; index.html harus berada di root dan api/alumni.js harus berada di folder api.

FITUR YANG DIBAWA
- Dashboard statistik
- Form input alumni
- Directory alumni dengan pencarian, filter tahun, pagination
- Export Excel dan PDF
- Tombol buka Spreadsheet

KEAMANAN
- Endpoint Apps Script memeriksa API_SHARED_SECRET.
- API secret hanya berada di Vercel Environment Variables dan Apps Script Script Properties.
- Karena repository/aplikasi Vercel dapat diakses publik, form input juga dapat diakses publik kecuali ditambahkan proteksi login/akses. Pertimbangkan Vercel Deployment Protection atau autentikasi pengguna sebelum digunakan untuk data pribadi.
- Jangan membagikan URL rahasia, API secret, atau data pribadi alumni.
- Aplikasi menggunakan Spreadsheet aktif dari project Apps Script yang bound. Pastikan project terikat ke Spreadsheet Alumni, bukan Spreadsheet Buku Induk atau Guru Piket.

CATATAN SETUP
File setup.txt dari sumber digabungkan ke Code.gs agar helper initSheet_ tersedia.
setupDatabase() menambahkan lima baris contoh HANYA jika sheet Data_Alumni kosong. Jangan menjalankannya pada database produksi jika tidak menginginkan data contoh.

UJI SETELAH DEPLOY
1. Dashboard menampilkan statistik sesuai sheet Data_Alumni.
2. Directory menampilkan alumni, pencarian/filter/pagination berfungsi.
3. Export Excel dan PDF menghasilkan data yang sesuai.
4. Uji simpan data hanya setelah disepakati karena akan menambah baris permanen pada database.
5. Tombol Database Spreadsheet membuka Spreadsheet Alumni yang benar.

PEMILIKAN DAN KEBERLANJUTAN
Simpan salinan source code, dokumentasi, URL deployment, dan prosedur maintenance di bawah kendali sekolah. Spreadsheet dan seluruh data tetap milik institusi.
