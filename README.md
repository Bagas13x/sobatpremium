# Sobat Premium — Next.js Full-Stack

Toko akun aplikasi premium harga pelajar. Next.js 15 (App Router) + React 19, dengan API, database, login, pembayaran QRIS KiPay, dan laporan WhatsApp/Telegram di server.

## Menjalankan

```bash
npm install
cp .env.example .env.local   # isi kunci bila sudah punya
npm run dev                  # http://localhost:3000
# produksi
npm run build && npm start
```

Akun admin awal: **admin@sobatpremium.id / admin123**. Ganti segera di Profil › Ganti password.
Lupa password admin: `npm run reset-admin` (atau `npm run reset-admin -- passwordBaru`).

## Stack

| Lapisan    | Teknologi                                                                                                                                             |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework  | Next.js 15 App Router (Server Components + Route Handlers)                                                                                            |
| UI         | React 19, CSS global (tanpa framework), font Fredoka + Sora                                                                                           |
| Animasi    | GSAP + ScrollTrigger (judul per kata, parallax), Lenis (smooth scroll), Motion (kartu masuk & hover)                                                  |
| Auth       | Cookie httpOnly bertanda tangan HMAC, password scrypt, pembatasan percobaan login                                                                     |
| Database   | **Firebase Firestore** lewat Firebase Admin SDK (otomatis memakai file JSON lokal bila `FIREBASE_SERVICE_ACCOUNT` kosong)                             |
| Media      | Foto & video diubah ke base64, dipecah per 800 KB di `media/{nama}/chunks`, disajikan ulang sebagai biner dengan cache memori + cache browser 1 tahun |
| Analytics  | Firebase Analytics (dimuat malas di browser)                                                                                                          |
| Pembayaran | KiPay QRIS (create, status, cancel, simulate sandbox) + webhook HMAC-SHA256                                                                           |
| Notifikasi | Telegram Bot API + Fonnte (WhatsApp)                                                                                                                  |
| Upload     | Validasi tipe & magic bytes, foto dikecilkan di browser, disajikan lewat `/api/media/*`                                                               |

## Halaman

`/` beranda · `/produk` · `/produk/[id]` · `/informasi` · `/informasi/[id]` · `/news` · `/news/[id]` · `/testimoni` · `/testimoni/[id]` · `/troli` · `/status` · `/struk/[id]` · `/profil` · `/login` · `/daftar` · `/privasi` · `/admin/[bagian]`

Bagian admin: dashboard, user, order, produk, informasi, logo, voucher, footer, news, menu, testimoni, privasi, foto, homepage, pembayaran, preview.

## Menghubungkan Firebase (project `sobatprem`)

1. Firebase Console › Build › **Firestore Database** › Create database (mode production, lokasi `asia-southeast2` Jakarta).
2. Project settings › **Service accounts** › _Generate new private key_ → unduh file JSON.
3. Isi `FIREBASE_SERVICE_ACCOUNT` di `.env.local` dengan isi JSON tersebut dalam satu baris (atau base64-nya: `base64 -w0 file.json`).
4. Pasang rules: `npm i -g firebase-tools && firebase login && firebase deploy --only firestore:rules,firestore:indexes`.
5. Jalankan `npm run dev`. Saat pertama kali, data awal (produk, menu, admin) otomatis ditulis ke Firestore.

Tanpa langkah 2–3 aplikasi tetap berjalan memakai database lokal `data/db.json`.

### Firestore failover

Failover mendukung sampai tiga project Firestore. Isi `FIREBASE_SERVICE_ACCOUNT` untuk Firebase 1, `FIREBASE_SERVICE_ACCOUNT_FALLBACK` untuk Firebase 2, dan `FIREBASE_SERVICE_ACCOUNT_THIRD` untuk Firebase 3 dengan JSON satu baris atau base64-nya di environment server/hosting. Untuk lokal, variabel `FIREBASE_SERVICE_ACCOUNT_FILE`, `FIREBASE_SERVICE_ACCOUNT_FALLBACK_FILE`, dan `FIREBASE_SERVICE_ACCOUNT_THIRD_FILE` dapat menunjuk langsung ke file JSON lokal yang di-ignore Git. `FIREBASE_PROJECT_ID_FALLBACK` dan `FIREBASE_PROJECT_ID_THIRD` bersifat opsional bila project ID sudah ada di JSON service account. Jangan masukkan private key ke database aplikasi, halaman admin, Git, atau browser.

Saat data utama tersedia, koleksi dan media disalin ke project lain yang dikonfigurasi. Jika sebuah project menolak tulis karena kuota, project itu dilewati dan operasi dilanjutkan pada project sehat yang tersinkron. Project yang penuh diuji ulang setiap lima menit; saat bisa ditulis lagi, data disalin kembali sebelum project tersebut bergabung sebagai replika. Bila seluruh project penuh, perubahan ditolak sampai setidaknya satu project dapat ditulis. Firestore tidak menyediakan transaksi atomik lintas-project, jadi gangguan jaringan bersamaan dapat menunda sinkronisasi; periksa status di Admin › Pembayaran.

Halaman admin menampilkan project aktif, replika, dan kuota yang pernah terdeteksi penuh. Firebase Admin SDK tidak menyediakan angka pemakaian harian atau tanggal reset kuota; nilai tersebut ditampilkan sebagai tidak tersedia. Angka dan jadwal yang akurat memerlukan Google Cloud Monitoring, izin tambahan pada masing-masing project, serta pengetahuan tentang billing plan dan quota metric yang digunakan. Pemulihan otomatis memeriksa apakah project kembali bisa ditulis, bukan menjanjikan waktu reset tertentu.

Untuk menambah project ketiga, atur `FIREBASE_SERVICE_ACCOUNT_THIRD` dan `FIREBASE_PROJECT_ID_THIRD` pada environment server/Vercel lalu deploy ulang. Halaman admin tidak menyimpan service-account key. Tampilan website dan skema database tidak berubah.

Tampilan halaman memakai snapshot server yang diperbarui setiap 60 detik agar halaman tetap terbaca saat Firestore sementara bermasalah. Jika snapshot belum pernah tersedia, aplikasi menampilkan katalog default read-only dengan stok ditutup dan tanpa testimoni/pesanan; data ini bukan data live.

## KiPay

`.env.local` sudah berisi `KIPAY_API_KEY` dan `KIPAY_PAY_LINK`. Bila pembuatan QR otomatis ditolak/gagal, pembeli diberi tombol menuju link pembayaran KiPay beserta nominalnya, lalu admin memverifikasi lewat Admin › Order › _Tandai lunas manual_. Untuk uji tanpa KiPay: `KIPAY_MODE=demo`.

## Konfigurasi `.env.local`

| Variabel                                 | Fungsi                                                          |
| ---------------------------------------- | --------------------------------------------------------------- |
| `SESSION_SECRET`                         | Rahasia cookie login (string acak ≥ 32 karakter)                |
| `KIPAY_API_KEY`                          | Kunci project KiPay live. Pembayaran tidak tersedia jika kosong |
| `KIPAY_WEBHOOK_SECRET`                   | Rahasia webhook KiPay                                           |
| `TG_BOT_TOKEN`, `TG_CHAT_ID`             | Bot Telegram dan chat admin untuk status pesanan                |
| `TG_WEBHOOK_SECRET`                      | Secret verifikasi webhook Telegram                              |
| `APP_URL`                                | URL HTTPS deployment untuk pemasangan webhook Telegram          |
| `FONNTE_TOKEN`, `WA_TARGET`              | Laporan transaksi ke WhatsApp                                   |
| `FIREBASE_SERVICE_ACCOUNT`               | JSON service account Firebase Admin (wajib untuk Firestore)     |
| `FIREBASE_SERVICE_ACCOUNT_FILE`          | Path JSON service account Firebase 1 untuk lokal                |
| `FIREBASE_SERVICE_ACCOUNT_FALLBACK`      | JSON service account untuk Firebase 2 (opsional)                |
| `FIREBASE_SERVICE_ACCOUNT_FALLBACK_FILE` | Path JSON service account Firebase 2 untuk lokal                |
| `FIREBASE_PROJECT_ID_FALLBACK`           | Project ID Firebase 2 bila tidak diambil dari JSON              |
| `FIREBASE_SERVICE_ACCOUNT_THIRD`         | JSON service account untuk Firebase 3 (opsional)                |
| `FIREBASE_SERVICE_ACCOUNT_THIRD_FILE`    | Path JSON service account Firebase 3 untuk lokal                |
| `FIREBASE_PROJECT_ID_THIRD`              | Project ID Firebase 3 bila tidak diambil dari JSON              |
| `NEXT_PUBLIC_FIREBASE_*`                 | Konfigurasi web Firebase (publik, untuk Analytics)              |
| `KIPAY_PAY_LINK`                         | Link halaman pembayaran KiPay (cadangan)                        |
| `DATA_STORE=local`                       | Paksa database lokal walau service account ada                  |
| `DATA_DIR`                               | Lokasi database & unggahan lokal (default `./data`)             |
| `COOKIE_SECURE=1`                        | Paksa cookie secure (otomatis aktif di balik proxy HTTPS)       |

URL webhook untuk dashboard KiPay: `https://domain-kamu/api/webhook/kipay`.

Setelah `APP_URL` diisi dengan domain HTTPS deployment, jalankan `npm run telegram:webhook` untuk memasang webhook bot. Bot hanya menerima update dari `TG_CHAT_ID`; tombol status dan reply catatan langsung memperbarui order.

## Catatan deploy

Dengan Firestore aktif, data & media tersimpan di Firebase sehingga bisa di-deploy ke Vercel, Firebase App Hosting, VPS, atau Railway. Isi semua variabel `.env.local` di pengaturan environment hosting. Satu instance server menyimpan cache data di memori dan disinkronkan dengan `onSnapshot`.

## Navigasi

- Beranda: bar melayang berisi logo, troli, akun, dan menu.
- Halaman lain: hanya tombol **Kembali** dan **Menu**.
- Menu: panel melayang (tanpa blur) dengan submenu bertingkat; isi diatur di Admin › Menu Navigasi.
