import crypto from 'node:crypto';
import { DEFAULT_BADGES } from './badges.js';

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt$${salt}$${crypto.scryptSync(String(pw), salt, 64).toString('hex')}`;
}
const img = k => ({ type: 'image', src: k === 'logo' ? '/pwa-512.png' : `/media/${k}.webp` });

export function seedData({ includeDemo = true } = {}) {
  const now = Date.now(), day = 864e5;
  let seedSequence = 0;
  const sid = () => 'seed-' + String(++seedSequence).padStart(4, '0');
  const P = (title, category, price, stock, desc, features, extra = {}) => ({ id: sid(), title, category, price, stock, duration: '1 Bulan', desc, features, media: null, hero: false, best: false, sold: 0, voucherId: '', createdAt: now, ...extra });
  const products = [
    P('YouTube Music Aktivasi', 'App Premium', 20000, 87, 'YouTube Music + YouTube Premium aktivasi ke akun sendiri. Bisa perpanjang durasi cukup 10K per bulan.', 'Mendengarkan musik tanpa gangguan iklan\nAkses jutaan lagu dan playlist dari berbagai genre\nBisa memutar musik di background saat membuka aplikasi lain\nMendukung fitur download untuk mendengarkan secara offline\nSupport di Android, iPhone, laptop, dan Smart TV\nTinggal login dan langsung digunakan dengan mudah', { hero: true, best: true, sold: 214, media: img('ytm') }),
    P('Bstation Sharing', 'App Premium', 15000, 9, 'Anime, donghua, dan drama Asia tanpa iklan dengan subtitle Indonesia.', 'Tanpa iklan\nKualitas hingga 1080P\nEpisode lebih awal\nDownload offline', { best: true, sold: 180, media: img('bili') }),
    P('Spotify Premium Aktivasi', 'App Premium', 30000, 24, 'Spotify Premium individu diaktifkan ke akunmu sendiri.', 'Bebas iklan\nKualitas audio tinggi\nDownload lagu dan podcast\nGaransi penuh selama durasi', { best: true, sold: 176, media: img('spotify') }),
    P('Spotify Perpanjang', 'App Premium', 15000, 40, 'Perpanjang durasi Spotify Premium yang sudah aktif.', 'Lanjut tanpa ganti akun\nPlaylist tetap aman\nGaransi penuh', { best: true, sold: 150, media: img('spotify') }),
    P('Canva Pro Invite', 'App Premium', 5000, 31, 'Undangan tim Canva Pro untuk presentasi kuliah, poster, dan konten.', 'Jutaan template premium\nBackground remover\nMagic resize\nKolaborasi tim', { best: true, sold: 160, media: img('canva') }),
    P('CapCut Pro', 'App Premium', 22000, 40, 'Edit video tugas dan konten tanpa watermark dengan efek premium.', 'Tanpa watermark\nEfek dan transisi premium\nAuto caption\nCloud storage', { best: true, sold: 120, media: img('capcut') }),
    P('YouTube Music Family Slot', 'App Premium', 30000, 20, 'Slot keluarga YouTube Music dan YouTube Premium memakai email sendiri.', 'Pakai email pribadi\nBebas iklan di YouTube\nPutar di latar belakang\nDownload offline', { sold: 70, media: img('ytm_icon') }),
    P('Viu Premium', 'Streaming', 10000, 305, 'Drama Korea dan Asia terbaru tanpa iklan.', 'Tanpa iklan\nEpisode lebih cepat\nDownload offline\nKualitas HD', { sold: 80 }),
    P('Microsoft 365 Family Slot', 'Kerja', 25000, 31, 'Word, Excel, PowerPoint versi lengkap plus OneDrive 1 TB.', 'Office desktop dan mobile\nOneDrive 1 TB\nBisa 5 perangkat', { sold: 99 }),
    P('Zoom Pro', 'Kerja', 30000, 12, 'Rapat organisasi dan kelas online tanpa batas 40 menit.', 'Meeting hingga 30 jam\n100 peserta\nCloud recording', { sold: 60 }),
    P('Duolingo Super', 'Belajar', 17000, 65, 'Belajar bahasa tanpa iklan dengan hati tak terbatas.', 'Hati tak terbatas\nTanpa iklan\nLatihan kesalahan pribadi', { sold: 45 }),
    P('Grammarly Premium', 'Belajar', 24000, 18, 'Cek grammar, nada, dan kejelasan tulisan esai berbahasa Inggris.', 'Saran gaya dan nada\nDeteksi plagiarisme\nAdd-on Word dan browser', { sold: 38 })
  ];
  const admin = { id: sid(), username: 'Admin Sobat', email: process.env.ADMIN_EMAIL || 'sobatpremium@gmail.com', phone: '', pass: hashPassword(process.env.ADMIN_PASSWORD || crypto.randomBytes(24).toString('hex')), role: 'admin', avatar: '', createdAt: now, streak: null };
  const T = (name, html, rating, pi, d) => ({ id: sid(), userId: '', name, html, rating, productId: products[pi].id, photos: [], likes: [], dislikes: [], status: 'tampil', createdAt: now - d * day });
  const M = (label, link, kids = []) => ({ id: sid(), label, link, children: kids.map(([l, k]) => ({ id: sid(), label: l, link: k })) });
  const data = {
    v: 4,
    badges: DEFAULT_BADGES.map(badge => ({ ...badge, createdAt: now })), badgeClaims: [],
    products, vouchers: [], orders: [], comments: [], activity: [], notifLog: [], demoTx: {}, autoStocks: {}, avatarCatalog: [],
    users: [admin],
    infos: [
      { id: sid(), title: 'Garansi full durasi', tag: 'Layanan', size: 'lebar', color: 'c-blue', desc: 'Akun bermasalah sebelum masa aktif habis? Kirim laporan lewat halaman Status Pemesanan, tim kami ganti akun tanpa biaya tambahan.', media: null, createdAt: now },
      { id: sid(), title: 'Pembayaran QRIS otomatis', tag: 'Pembayaran', size: 'normal', color: 'c-pink', desc: 'Scan QRIS dari e-wallet atau m-banking apa pun. Status pesanan berubah sendiri setelah dana masuk.', media: null, createdAt: now - 1 },
      { id: sid(), title: 'Jam operasional admin', tag: 'Info', size: 'tinggi', color: 'c-yellow', desc: 'Admin aktif setiap hari 08.00–23.00 WIB. Pesanan di luar jam tersebut diproses pagi berikutnya.', media: null, createdAt: now - 2 },
      { id: sid(), title: 'Streak belanja', tag: 'Hadiah', size: 'normal', color: 'c-cream', desc: 'Tujuh pesanan lunas menghadirkan voucher gratis satu bulan. Pantau apinya di halaman profil.', media: null, createdAt: now - 3 },
      { id: sid(), title: 'Data akun aman', tag: 'Keamanan', size: 'lebar', color: 'c-blue', desc: 'Detail login dikirim lewat catatan admin di halaman pesananmu, bukan lewat kolom komentar publik.', media: null, createdAt: now - 4 }
    ],
    news: [
      { id: sid(), title: 'Restok besar Canva Pro jelang musim tugas akhir', tag: 'Restok', excerpt: 'Slot Canva Pro Invite ditambah untuk kebutuhan presentasi sidang dan poster.', content: '<p>Slot baru langsung aktif setelah pembayaran terkonfirmasi.</p><h3>Cara aktivasi</h3><ul><li>Checkout Canva Pro Invite</li><li>Bayar lewat QRIS</li><li>Terima undangan tim lewat email</li></ul>', media: img('logo'), createdAt: now - day },
      { id: sid(), title: 'Struk pembayaran digital sudah tersedia', tag: 'Update', excerpt: 'Setiap transaksi lunas kini punya struk yang bisa dicetak atau disimpan sebagai PDF.', content: '<p>Buka Status Pemesanan, lalu tekan ikon struk pada pesanan yang sudah lunas.</p>', media: img('logo'), createdAt: now - 2 * day },
      { id: sid(), title: 'Tips memilih paket streaming untuk anak kos', tag: 'Tips', excerpt: 'Bandingkan harga per bulan, jumlah perangkat, dan kualitas video sebelum checkout.', content: '<p>Paket sharing cocok untuk satu orang, paket family lebih hemat bila dipakai bersama.</p>', media: img('logo'), createdAt: now - 3 * day },
      { id: sid(), title: 'Streak belanja kini tersimpan di akunmu', tag: 'Fitur', excerpt: 'Setiap pesanan lunas menyalakan api streak. Tujuh pesanan lunas berarti satu bulan gratis.', content: '<p>Streak tersimpan di server, jadi tetap ada walau kamu ganti perangkat.</p>', media: img('logo'), createdAt: now - 4 * day },
      { id: sid(), title: 'Jadwal maintenance sistem pembayaran', tag: 'Info', excerpt: 'Pembayaran QRIS libur sejenak setiap Minggu pukul 02.00–03.00 WIB.', content: '<p>Pesanan tetap bisa dibuat dan dibayar setelah sistem kembali aktif.</p>', media: img('logo'), createdAt: now - 5 * day },
      { id: sid(), title: 'YouTube Music kini bisa perpanjang 10K', tag: 'Promo', excerpt: 'Pemilik akun aktivasi bisa memperpanjang durasi cukup Rp10.000 per bulan.', content: '<p>Hubungi admin lewat tombol konfirmasi di halaman pesanan.</p>', media: img('logo'), createdAt: now - 6 * day }
    ],
    logos: [['Sobat Premium', 'logo'], ['Universitas Bina Sarana Informatika', 'logo'], ['Tokko Marketplace', 'logo'], ['YouTube Music', 'logo'], ['Spotify', 'logo'], ['CapCut', 'logo'], ['Canva', 'logo'], ['Bstation', 'logo']]
      .map(([name, k]) => ({ id: sid(), name, link: '/produk', media: img(k), createdAt: now })),
    footerLinks: [['Layanan', 'Semua Layanan', '/produk'], ['Layanan', 'Informasi', '/informasi'], ['Layanan', 'Sobat News', '/news'], ['Bantuan', 'Status Pemesanan', '/status'], ['Bantuan', 'Testimoni', '/testimoni'], ['Bantuan', 'Kebijakan Privasi', '/privasi'], ['Sosial', 'Instagram', 'https://instagram.com/'], ['Sosial', 'TikTok', 'https://tiktok.com/'], ['Sosial', 'Telegram', 'https://t.me/']]
      .map(([group, label, url]) => ({ id: sid(), group, label, url, createdAt: now })),
    menu: [
      M('Beranda', '/'),
      M('Semua Layanan', '/produk', [['App Premium', '/produk?k=App%20Premium'], ['Streaming', '/produk?k=Streaming'], ['Kerja', '/produk?k=Kerja'], ['Belajar', '/produk?k=Belajar'], ['Lihat semua', '/produk']]),
      M('Informasi', '/informasi', [['Semua Informasi', '/informasi'], ['Sobat News', '/news'], ['Kebijakan Privasi', '/privasi']]),
      M('Testimoni', '/testimoni', [['Semua Testimoni', '/testimoni'], ['Tulis Testimoni', '/testimoni#tulis']])
    ],
    testimonials: [
      T('Nadia R.', '<p><b>Cepat banget.</b> Bayar QRIS, lima menit kemudian akun YouTube Music sudah aktif.</p>', 5, 0, 2),
      T('Bima S.', '<p>Canva Pro sangat membantu tugas desain kampus. Harga pelajar beneran.</p>', 5, 4, 3),
      T('Rara A.', '<blockquote>Admin responsif, akun sempat logout langsung diganti.</blockquote>', 4, 2, 5)
    ],
    privacy: '<h2>Kebijakan Privasi</h2><p>Sobat Premium menyimpan nama, email, dan nomor WhatsApp hanya untuk memproses pesanan dan mengirim detail akun.</p><h3>Data pembayaran</h3><p>Pembayaran diproses oleh penyedia QRIS. Sobat Premium tidak menyimpan data kartu atau rekening pembeli.</p><h3>Sertifikasi layanan</h3><ul><li>Garansi penggantian akun selama durasi aktif</li><li>Pengembalian dana untuk stok kosong</li><li>Laporan transaksi tercatat otomatis</li></ul>',
    home: {
      headline: 'Sobat Premium', red: 'Harga Pelajar', tagline: 'Aplikasi premium buat belajar, kerja, dan hiburan dengan harga yang ramah kantong mahasiswa.',
      coin: { front: { type: 'video', src: '/media/hero-logo.mp4' }, back: { type: 'image', src: '/media/ubsi2.jpeg' }, interval: 10, label: 'Semua Layanan', link: '/produk' },
      paymentMarks: [
        { id: 'maybank', name: 'Maybank', width: 132, media: { type: 'image', src: '/media/maybank-mark.png' } },
        { id: 'banking-apps', name: 'Pembayaran via aplikasi bank', width: 132, media: { type: 'image', src: '/media/banking-apps.png' } },
        { id: 'qris', name: 'QRIS', width: 132, media: { type: 'image', src: '/media/qris-standard.png' } }
      ],
      popup: { active: true, title: 'Harga pelajar, kualitas premium', text: 'Bayar QRIS otomatis, detail akun dikirim ke halaman pesananmu. Kumpulkan streak untuk dapat 1 bulan gratis.', media: img('logo'), link: '/produk', button: 'Lihat semua layanan' }
    },
    settings: { storeName: 'Sobat Premium', tax: 500, waAdmin: '6281234567890', founder: 'Founder', founderName: 'Raihaan Bagastiam Pratama', expireMin: 15, menuLabel: 'Universitas Bina Sarana Informatika', rewardValue: 20000, rewardTarget: 7, footerDescription: 'Pilih aplikasi premium buat kuliah, kerja, atau hiburan. Bayar pakai QRIS, lalu cek detailnya di halaman pesanan.', footerDescriptionUrl: '', footerPrivacyLabel: 'Kebijakan Privasi & Sertifikasi Layanan', footerPrivacyUrl: '/privasi', footerBigText: 'Sobat Premium', footerBigUrl: '', footerCopyrightText: 'Sobat Premium', footerCopyrightUrl: '', footerLocationText: 'Universitas Bina Sarana Informatika', footerLocationUrl: '' },
    secret: crypto.randomBytes(32).toString('hex'),
    flags: { newsInInfo: true }
  };
  if (!includeDemo) {
    for (const key of ['products', 'vouchers', 'orders', 'comments', 'activity', 'notifLog', 'infos', 'news', 'logos', 'footerLinks', 'testimonials', 'avatarCatalog']) data[key] = [];
    data.home.popup.active = false;
    data.menu = [];
  }
  return data;
}
