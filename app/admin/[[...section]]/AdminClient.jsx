'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Media from '@/components/Media';
import RichEditor from '@/components/RichEditor';
import { CrudSection, MediaField, Modal } from './AdminUI';
import { api, toast, confirmBox, waLink } from '@/lib/client';
import { rp, fmtDT, fmtD, STATUS, plain } from '@/lib/format';
import { allProfileAvatars, PROFILE_AVATARS } from '@/lib/profile-avatars';
import { availableStock } from '@/lib/auto-stock';
import { getUserBadges } from '@/lib/badges';
import { BadgeMark, BadgeMarks } from '@/components/BadgeUI';

const SIDE = [['dashboard', 'Dashboard', 'Statistik & order'], ['user', 'User', 'Lihat data user & aktivitas'], ['badge', 'Badge', 'Katalog & tugas customer'], ['order', 'Order', 'Status pesanan user'], ['produk', 'Produk', 'CRUD produk'], ['stok', 'Stok Otomatis', 'Kelola stok teks per produk'], ['informasi', 'Sobat News', 'Kelola kartu Sobat News'], ['logo', 'Logo Komoditas', 'Foto/logo marquee beranda'], ['voucher', 'Voucher', 'CRUD voucher diskon'], ['footer', 'Footer Link', 'CRUD link footer'], ['menu', 'Menu Navigasi', 'Menu hamburger & submenu'], ['testimoni', 'Testimoni', 'Moderasi, reaksi & komentar'], ['privasi', 'Kebijakan Privasi', 'Atur konten halaman privasi'], ['foto', 'Foto Profil', 'Kelola foto profil user'], ['homepage', 'Homepage', 'Koin hero & popup iklan'], ['pembayaran', 'Pembayaran', 'KiPay, WhatsApp & Telegram'], ['preview', 'Preview', 'Lihat hasil realtime']];
const th = (m, t) => <div className="th"><Media m={m} title={t} /></div>;
function configs(d) {
  return {
    produk: { col: 'products', title: 'Produk', add: 'Tambah Produk', duplicate: true, visibility: true, note: 'Stok manual tidak berubah saat menambah stok otomatis. Total tersedia = stok manual + stok otomatis.', def: () => ({ category: 'App Premium', duration: '1 Bulan', stock: 10, hero: false, best: false, voucherId: '' }),
      fields: [{ k: 'title', l: 'Judul produk', t: 'text', req: 1 }, { k: 'category', l: 'Kategori', t: 'datalist', opts: [...new Set(['App Premium', 'Streaming', 'Kerja', 'Belajar', ...d.products.map(p => p.category)])], req: 1, half: 1 }, { k: 'duration', l: 'Durasi', t: 'text', ph: '1 Bulan', half: 1 }, { k: 'price', l: 'Harga (Rp)', t: 'number', req: 1, half: 1, min: 0 }, { k: 'stock', l: 'Stok manual', t: 'number', half: 1, min: 0 }, { k: 'voucherId', l: 'Voucher', t: 'select', opts: [['', 'Tanpa voucher'], ...d.vouchers.filter(v => !v.ownerId).map(v => [v.id, v.code])] }, { k: 'desc', l: 'Deskripsi', t: 'textarea', req: 1 }, { k: 'features', l: 'Fitur (satu per baris)', t: 'textarea' }, { k: 'media', l: 'Foto / video produk (video diputar loop)', t: 'media' }, { k: 'hero', l: 'Jadikan produk hero di halaman utama', t: 'check' }, { k: 'best', l: 'Tandai sebagai produk terbaik', t: 'check' }],
      cols: [['', p => th(p.media, p.title)], ['Judul', p => <><b>{p.title}</b><br /><span className="muted">{p.category} · {p.duration}</span></>], ['Harga', p => rp(p.price)], ['Stok', p => { const stock = availableStock(d, p); return <b className={stock < 10 ? 'stock-low' : ''}>{stock}</b>; }], ['Terjual', p => p.sold || 0], ['Status', p => p.hidden ? <span className="chip gray">Tersembunyi</span> : <span className="chip green">Tampil</span>], ['Label', p => <>{p.hero && <span className="chip pink">Hero</span>} {p.best && <span className="chip">Terbaik</span>}</>]] },
    informasi: { col: 'infos', title: 'Sobat News', add: 'Tambah Sobat News', def: () => ({ size: 'normal', color: 'c-blue', tag: 'Info' }),
      fields: [{ k: 'title', l: 'Judul Sobat News', t: 'text', req: 1 }, { k: 'tag', l: 'Label', t: 'text', half: 1 }, { k: 'size', l: 'Ukuran kartu', t: 'select', opts: [['normal', 'Normal'], ['lebar', 'Lebar'], ['tinggi', 'Tinggi']], half: 1 }, { k: 'color', l: 'Warna (tanpa media)', t: 'select', opts: [['c-blue', 'Biru'], ['c-pink', 'Pink'], ['c-yellow', 'Kuning'], ['c-cream', 'Putih']] }, { k: 'desc', l: 'Deskripsi', t: 'textarea', req: 1 }, { k: 'media', l: 'Foto / video', t: 'media' }],
      cols: [['', x => th(x.media, x.title)], ['Judul', x => <b>{x.title}</b>], ['Label', x => <span className="chip">{x.tag}</span>], ['Ukuran', x => x.size], ['Tanggal', x => fmtD(x.createdAt)]] },
    logo: { col: 'logos', title: 'Logo Komoditas', add: 'Tambah Logo', note: 'Logo tampil sebagai stiker miring di marquee biru beranda (dua baris bergerak berlawanan arah).', def: () => ({ link: '/produk' }),
      fields: [{ k: 'name', l: 'Nama', t: 'text', req: 1 }, { k: 'link', l: 'Link saat diklik (/produk atau https://)', t: 'text' }, { k: 'media', l: 'Foto / logo (rasio 1:1)', t: 'media', accept: 'image/*', req: 1 }],
      cols: [['', x => th(x.media, x.name)], ['Nama', x => <b>{x.name}</b>], ['Link', x => <span className="muted">{x.link}</span>]] },
    badge: { col: 'badges', title: 'Badge customer', add: 'Tambah badge', note: 'Setiap badge bisa punya lambang, warna, atau foto sendiri. Foto menggantikan lambang. Atur juga tugas, metrik, dan syarat; tugas manual perlu bukti link dan persetujuan admin.', def: () => ({ label: 'BARU', metric: 'manual', threshold: 1, unit: 'tugas', icon: 'star', color: '#B4488A', active: true }),
      fields: [{ k: 'name', l: 'Nama badge', t: 'text', req: 1, half: 1 }, { k: 'label', l: 'Teks pill (maks. 18 karakter)', t: 'text', req: 1, half: 1 }, { k: 'active', l: 'Badge aktif', t: 'check' }, { k: 'description', l: 'Deskripsi singkat', t: 'textarea', req: 1 }, { k: 'taskDescription', l: 'Tugas untuk customer', t: 'textarea', req: 1 }, { k: 'metric', l: 'Jenis syarat', t: 'select', opts: [['streak', 'Hari streak terbaik'], ['spend', 'Total belanja lunas'], ['comments', 'Jumlah komentar'], ['orders', 'Jumlah order lunas'], ['testimonials', 'Testimoni tampil'], ['manual', 'Tugas manual + bukti link']], half: 1 }, { k: 'threshold', l: 'Target angka', t: 'number', req: 1, min: 1, half: 1 }, { k: 'unit', l: 'Satuan progress', t: 'text', ph: 'komentar / order / hari', half: 1 }, { k: 'icon', l: 'Lambang', t: 'select', opts: [['flame', 'Api'], ['crown', 'Mahkota'], ['chat', 'Komentar'], ['medal', 'Medali'], ['star', 'Bintang']], half: 1 }, { k: 'color', l: 'Warna', t: 'select', opts: [['#D9452B', 'Merah'], ['#C58A13', 'Emas'], ['#3A55C4', 'Biru'], ['#16856B', 'Hijau'], ['#B4488A', 'Pink']], half: 1 }, { k: 'media', l: 'Foto badge (opsional)', t: 'media', accept: 'image/*' }],
      cols: [['Badge', badge => <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><BadgeMark badge={{ ...badge, earned: true }} compact /><b>{badge.name}</b></div>], ['Tugas', badge => <span className="muted">{badge.taskDescription}</span>], ['Syarat', badge => `${badge.metric === 'spend' ? 'Rp' : ''}${badge.threshold} ${badge.unit || badge.metric}`], ['Status', badge => badge.active ? <span className="chip green">Aktif</span> : <span className="chip gray">Nonaktif</span>]] },
    voucher: { col: 'vouchers', title: 'Voucher', add: 'Tambah Voucher', note: 'Voucher aktif yang dicentang "tampil di beranda" muncul di bar promo biru halaman utama.', def: () => ({ type: 'percent', active: true, showHome: true, min: 0, quota: 0, productId: '' }),
      fields: [{ k: 'code', l: 'Kode', t: 'text', req: 1, half: 1 }, { k: 'type', l: 'Jenis', t: 'select', opts: [['percent', 'Persen (%)'], ['fixed', 'Nominal (Rp)']], half: 1 }, { k: 'value', l: 'Nilai diskon', t: 'number', req: 1, half: 1, min: 1 }, { k: 'min', l: 'Minimal belanja (Rp)', t: 'number', half: 1, min: 0 }, { k: 'quota', l: 'Kuota (0 = tanpa batas)', t: 'number', half: 1, min: 0 }, { k: 'expires', l: 'Berlaku sampai', t: 'date', half: 1 }, { k: 'productId', l: 'Berlaku untuk', t: 'select', opts: [['', 'Semua produk'], ...d.products.map(p => [p.id, p.title])] }, { k: 'active', l: 'Voucher aktif', t: 'check' }, { k: 'showHome', l: 'Tampilkan kode di bar promo beranda', t: 'check' }],
      cols: [['Kode', v => <><b>{v.code}</b>{v.ownerId && <><br /><span className="muted" style={{ fontSize: 12 }}>Hadiah streak · {d.users.find(u => u.id === v.ownerId)?.username || '-'}</span></>}</>], ['Diskon', v => v.type === 'percent' ? v.value + '%' : rp(v.value)], ['Min.', v => rp(v.min)], ['Terpakai', v => `${v.used || 0}/${v.quota || '∞'}`], ['Sampai', v => v.expires || '-'], ['Status', v => <>{v.active ? <span className="chip green">Aktif</span> : <span className="chip gray">Nonaktif</span>} {v.showHome && !v.ownerId && <span className="chip">Beranda</span>}</>]] },
    footer: { col: 'footerLinks', title: 'Footer Link', add: 'Tambah Link', order: 1, def: () => ({ group: 'Layanan' }),
      fields: [{ k: 'group', l: 'Grup', t: 'datalist', opts: [...new Set(['Layanan', 'Bantuan', 'Sosial', ...d.footerLinks.map(l => l.group)])], req: 1 }, { k: 'label', l: 'Teks link', t: 'text', req: 1 }, { k: 'url', l: 'URL (https://... atau /halaman)', t: 'text', req: 1 }],
      cols: [['Grup', l => <span className="chip">{l.group}</span>], ['Teks', l => <b>{l.label}</b>], ['URL', l => <span className="muted">{l.url}</span>]] },
    menu: { col: 'menu', title: 'Menu Navigasi', add: 'Tambah Menu', order: 1, note: 'Menu tampil besar di hamburger. Menu yang punya submenu membuka daftar kecil (contoh: Semua Layanan › – App Premium). Troli, Status Pesanan, Masuk/Profil & Admin selalu tampil sebagai tombol kecil.', def: () => ({ link: '/', children: [] }),
      fields: [{ k: 'label', l: 'Nama menu', t: 'text', req: 1, half: 1 }, { k: 'link', l: 'Link (/halaman atau https://)', t: 'text', half: 1 }, { k: 'children', l: 'Submenu (satu per baris: Nama | link)', t: 'lines', ph: 'App Premium | /produk?k=App%20Premium', help: 'Kosongkan bila menu langsung membuka link.' }],
      cols: [['Menu', m => <><b>{m.label}</b><br /><span className="muted">{m.link}</span></>], ['Submenu', m => m.children?.length ? m.children.map(c => <span key={c.id} className="chip" style={{ margin: 2 }}>– {c.label}</span>) : <span className="muted">Tanpa submenu</span>]] }
  };
}

export default function AdminClient({ section, meId }) {
  const sec = SIDE.some(s => s[0] === section) ? section : 'dashboard';
  const protectedSections = ['user', 'badge', 'foto', 'pembayaran', 'stok'];
  const requiresPassword = protectedSections.includes(sec);
  const [d, setD] = useState(null), [loadError, setLoadError] = useState(''); const router = useRouter(); const loading = useRef(false);
  const [unlockedSection, setUnlockedSection] = useState(''), [sectionPassword, setSectionPassword] = useState(''), [accessError, setAccessError] = useState(''), [accessBusy, setAccessBusy] = useState(false);
  const locked = requiresPassword && unlockedSection !== sec;
  const reload = useCallback(async () => {
    if (locked) return;
    if (loading.current) return;
    loading.current = true;
    try { setD(await api(`/api/admin/site?section=${encodeURIComponent(sec)}`)); setLoadError(''); }
    catch (e) { setLoadError(e.message); toast(e.message, 'err'); }
    finally { loading.current = false; }
  }, [locked, sec]);
  useEffect(() => {
    if (locked) { setD(null); setLoadError(''); return; }
    reload();
  }, [locked, reload]);
  const unlockSection = async event => {
    event.preventDefault(); setAccessBusy(true); setAccessError('');
    try { await api('/api/admin/section-access', { method: 'POST', body: { section: sec, password: sectionPassword } }); setUnlockedSection(sec); setSectionPassword(''); }
    catch (error) { setAccessError(error.message); }
    finally { setAccessBusy(false); }
  };
  const head = (t, right) => <div className="adm-head"><h2>{t}</h2><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{right}<button type="button" className="btn btn-soft btn-sm" onClick={reload}>Muat ulang</button></div></div>;
  const done = () => { reload(); router.refresh(); };
  let body = <div className="skeleton" style={{ height: 420 }} />;
  if (locked) body = <form className="panel admin-section-lock" onSubmit={unlockSection}>
    <h2 className="h3">Bagian ini terkunci</h2><p className="muted">Masukkan password admin untuk membuka {SIDE.find(item => item[0] === sec)?.[1]}.</p>
    <label className="field"><span>Password</span><input className="input" type="password" autoComplete="current-password" value={sectionPassword} onChange={event => setSectionPassword(event.target.value)} required /></label>
    {accessError && <p className="error" role="alert">{accessError}</p>}
    <button className="btn btn-blue" disabled={accessBusy || !sectionPassword}>{accessBusy ? 'Memeriksa...' : 'Buka bagian'}</button>
  </form>;
  else if (d) {
    const C = configs(d)[sec];
    const Sec = { dashboard: Dashboard, user: Users, badge: BadgeAdmin, order: Orders, testimoni: Testi, privasi: Privacy, foto: Photos, stok: AutoStock, homepage: Homepage, pembayaran: Payment, preview: Preview }[sec];
    body = sec === 'badge' ? <BadgeAdmin key={sec} d={d} reload={done} head={head} /> : sec === 'footer' ? <FooterAdmin key={sec} d={d} reload={done} head={head} /> : C ? <CrudSection key={sec} cfg={C} items={d[C.col]} reload={done} head={head} /> : <Sec key={sec} d={d} reload={done} head={head} meId={meId} />;
  } else if (loadError) body = <div className="panel"><p>Data admin gagal dimuat: {loadError}</p><button type="button" className="btn btn-blue btn-sm" onClick={reload}>Coba lagi</button></div>;
  return <div className="wrap"><div className="admin">
    <aside className="side" data-lenis-prevent><h5>NAVIGASI ADMIN</h5>{SIDE.map(([k, t, s]) => <Link key={k} href={`/admin/${k}`} className={k === sec ? 'on' : ''}><b>{t}</b><small>{s}</small></Link>)}</aside>
    <section className="adm-main">{body}</section></div></div>;
}

const FOOTER_DEFAULTS = {
  footerDescription: 'Pilih aplikasi premium buat kuliah, kerja, atau hiburan. Bayar pakai QRIS, lalu cek detailnya di halaman pesanan.', footerDescriptionUrl: '',
  footerPrivacyLabel: 'Kebijakan Privasi & Sertifikasi Layanan', footerPrivacyUrl: '/privasi',
  footerBigText: 'Sobat Premium', footerBigUrl: '',
  footerCopyrightText: 'Sobat Premium', footerCopyrightUrl: '',
  footerLocationText: 'Universitas Bina Sarana Informatika', footerLocationUrl: ''
};
function FooterAdmin({ d, reload, head }) {
  const [values, setValues] = useState(() => ({ ...FOOTER_DEFAULTS, ...d.settings }));
  const [busy, setBusy] = useState(false);
  useEffect(() => { setValues({ ...FOOTER_DEFAULTS, ...d.settings }); }, [d.settings]);
  const set = key => event => setValues(current => ({ ...current, [key]: event.target.value }));
  const save = async event => {
    event.preventDefault(); setBusy(true);
    try { await api('/api/admin/site', { method: 'PUT', body: { settings: values } }); toast('Konten footer disimpan.', 'ok'); reload(); }
    catch (error) { toast(error.message, 'err'); }
    finally { setBusy(false); }
  };
  const input = (key, label, placeholder = '') => <div className="field"><label htmlFor={`footer-${key}`}>{label}</label><input className="input" id={`footer-${key}`} value={values[key] ?? ''} placeholder={placeholder} onChange={set(key)} /></div>;
  const textarea = (key, label) => <div className="field"><label htmlFor={`footer-${key}`}>{label}</label><textarea className="textarea" id={`footer-${key}`} value={values[key] ?? ''} onChange={set(key)} /></div>;
  return <>{head('Footer')}
    <form onSubmit={save} className="panel form-stack">
      <h3 className="h3">Teks dan tautan footer</h3>
      <div className="grid-2">
        {textarea('footerDescription', 'Deskripsi')}{input('footerDescriptionUrl', 'Link deskripsi (opsional)', 'https://... atau /halaman')}
        {input('footerPrivacyLabel', 'Teks kebijakan privasi')}{input('footerPrivacyUrl', 'Link kebijakan privasi (opsional)', 'https://... atau /halaman')}
        {input('footerBigText', 'Judul besar footer')}{input('footerBigUrl', 'Link judul besar (opsional)', 'https://... atau /halaman')}
        {input('footerCopyrightText', 'Teks hak cipta')}{input('footerCopyrightUrl', 'Link hak cipta (opsional)', 'https://... atau /halaman')}
        {input('footerLocationText', 'Teks lokasi')}{input('footerLocationUrl', 'Link lokasi (opsional)', 'https://... atau /halaman')}
      </div>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>Kosongkan URL agar teks tampil biasa. Teks dengan URL valid akan menjadi tautan bergaris bawah.</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn btn-blue" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan teks footer'}</button></div>
    </form>
    <CrudSection cfg={configs(d).footer} items={d.footerLinks || []} reload={reload} head={head} />
  </>;
}

function Dashboard({ d, head }) {
  const paid = d.orders.filter(o => o.paidAt), rev = paid.reduce((a, o) => a + o.total, 0);
  const days = Array.from({ length: 7 }, (_, i) => { const x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - 6 + i); return x; });
  const vals = days.map(x => paid.filter(o => o.paidAt >= +x && o.paidAt < +x + 864e5).reduce((a, o) => a + o.total, 0)); const mx = Math.max(...vals, 1);
  return <>{head('Dashboard', <Link className="btn btn-soft btn-sm" href="/admin/order">Kelola order</Link>)}
    <div className="kpis"><div className="kpi blue"><div className="k">Pendapatan lunas</div><div className="v">{rp(rev)}</div></div><div className="kpi"><div className="k">Total order</div><div className="v">{d.orders.length}</div></div><div className="kpi"><div className="k">Perlu diproses</div><div className="v">{d.orders.filter(o => o.status === 'diproses').length}</div></div><div className="kpi"><div className="k">User terdaftar</div><div className="v">{d.users.length}</div></div></div>
    <div className="grid-2" style={{ marginTop: 16 }}>
      <div className="panel" style={{ margin: 0 }}><b>Pendapatan 7 hari</b><svg viewBox="0 0 700 260" style={{ width: '100%', marginTop: 14 }} role="img" aria-label="Grafik pendapatan">{vals.map((v, i) => { const h = Math.round(v / mx * 190); return <g key={i}><rect x={i * 100 + 18} y={215 - h} width="64" height={Math.max(h, 3)} rx="14" fill={i === 6 ? '#3A55C4' : '#C9D2F3'}><title>{rp(v)}</title></rect><text x={i * 100 + 50} y="248" textAnchor="middle" fontSize="16" fill="#6B7287">{days[i].toLocaleDateString('id-ID', { weekday: 'short' })}</text>{v ? <text x={i * 100 + 50} y={205 - h} textAnchor="middle" fontSize="14" fontWeight="700" fill="#27406B">{Math.round(v / 1000)}K</text> : null}</g>; })}</svg></div>
      <div className="panel" style={{ margin: 0 }}><b>Status order</b><div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>{Object.entries(STATUS).map(([k, l]) => { const n = d.orders.filter(o => o.status === k).length; return <div key={k}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><span className={`sbadge s-${k}`} style={{ height: 26, fontSize: 12.5 }}>{l}</span><b>{n}</b></div><div style={{ height: 8, background: '#fff', border: '1px solid var(--line)', borderRadius: 9, marginTop: 6 }}><div style={{ height: '100%', width: `${d.orders.length ? n / d.orders.length * 100 : 0}%`, background: 'var(--blue)', borderRadius: 9 }} /></div></div>; })}</div></div>
    </div>
    <div className="panel" style={{ marginTop: 16 }}><b>Stok menipis</b><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>{d.products.filter(p => availableStock(d, p) < 10).map(p => <Link key={p.id} className="chip red" href="/admin/produk">{p.title}: {availableStock(d, p)}</Link>)}{!d.products.some(p => availableStock(d, p) < 10) && <span className="muted">Semua stok aman</span>}</div></div>
    <div className="panel"><b>Order terbaru</b><div className="tbl-wrap" style={{ marginTop: 12 }}><table className="tbl"><thead><tr><th>ID</th><th>Pembeli</th><th>Total</th><th>Status</th><th>Tanggal</th></tr></thead><tbody>{d.orders.slice(0, 8).map(o => <tr key={o.id}><td>#{o.id.slice(0, 8)}</td><td>{d.users.find(u => u.id === o.userId)?.username || '-'}</td><td>{rp(o.total)}</td><td><span className={`sbadge s-${o.status}`} style={{ height: 28, fontSize: 12.5 }}>{STATUS[o.status]}</span></td><td>{fmtDT(o.createdAt)}</td></tr>)}{!d.orders.length && <tr><td colSpan="5" className="empty">Belum ada order</td></tr>}</tbody></table></div></div>
    <div className="panel"><b>Log notifikasi WhatsApp &amp; Telegram</b><div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12, maxHeight: 320, overflow: 'auto' }} data-lenis-prevent>{d.notifLog.slice(0, 30).map(n => <div key={n.id} style={{ border: '1px solid var(--line)', borderRadius: 14, padding: '10px 14px', fontSize: 13 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><span className="chip">{n.kind}</span><span className="muted">{fmtDT(n.at)}</span></div><pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', marginTop: 6 }}>{n.text.slice(0, 260)}</pre><span className="muted">Hasil: {JSON.stringify(n.result)}</span></div>)}{!d.notifLog.length && <span className="muted">Belum ada notifikasi</span>}</div></div>
  </>;
}
function Users({ d, reload, head, meId }) {
  const [q, setQ] = useState(''), [acts, setActs] = useState(null), [pw, setPw] = useState(null), [badgeUser, setBadgeUser] = useState(null), [badgeBusy, setBadgeBusy] = useState('');
  const act = async (u, action) => {
    if (action === 'resetPassword' && !await confirmBox(`Buat password baru untuk ${u.username}?`, 'Reset', false)) return;
    try { const r = await api(`/api/admin/users/${u.id}`, { method: 'PUT', body: { action } }); if (r.password) setPw(r); toast('Berhasil', 'ok'); reload(); } catch (e) { toast(e.message, 'err'); }
  };
  const setBadge = async (badge, enabled) => {
    setBadgeBusy(badge.id);
    try {
      const result = await api(`/api/admin/users/${badgeUser.id}`, { method: 'PUT', body: { action: 'badge', badgeId: badge.id, enabled } });
      setBadgeUser(user => ({ ...user, badgeOverrides: result.badgeOverrides }));
      toast(enabled ? `${badge.name} diberikan` : `${badge.name} dicabut`, 'ok');
      reload();
    } catch (error) { toast(error.message, 'err'); }
    finally { setBadgeBusy(''); }
  };
  const del = async u => { if (!await confirmBox(`Hapus user ${u.username}? Pesanan tetap tersimpan.`, 'Hapus')) return; try { await api(`/api/admin/users/${u.id}`, { method: 'DELETE' }); reload(); } catch (e) { toast(e.message, 'err'); } };
  return <>{head('User', <input className="input pill" style={{ height: 44, width: 220 }} placeholder="Cari user..." value={q} onChange={e => setQ(e.target.value)} />)}
    <div className="tbl-wrap"><table className="tbl"><thead><tr><th /><th>User</th><th>HP</th><th>Role</th><th>Order</th><th>Streak</th><th>Bergabung</th><th /></tr></thead><tbody>
      {d.users.filter(u => (u.username + u.email).toLowerCase().includes(q.toLowerCase())).map(u => <tr key={u.id}><td><img src={u.avatar || '/pwa-512.png'} alt="" style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', background: 'var(--teal)' }} /></td><td><b>{u.username}</b><br /><BadgeMarks badges={getUserBadges(u, d)} compact /><br /><span className="muted">{u.email}</span></td><td>{u.phone || '-'}</td><td>{u.role === 'admin' ? <span className="chip pink">Admin</span> : <span className="chip">User</span>}</td><td>{d.orders.filter(o => o.userId === u.id).length}</td><td>{u.streak?.progress || 0}/{d.settings.rewardTarget} · {u.streak?.current || 0} hari</td><td>{fmtD(u.createdAt)}</td>
        <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}><button className="btn btn-soft btn-xs" onClick={() => setBadgeUser(u)}>Badge</button> <button className="btn btn-soft btn-xs" onClick={() => setActs(u)}>Aktivitas</button> <button className="btn btn-soft btn-xs" onClick={() => act(u, 'role')}>{u.role === 'admin' ? 'Jadikan user' : 'Jadikan admin'}</button> {u.id !== meId && <><button className="btn btn-soft btn-xs" onClick={() => act(u, 'resetPassword')}>Reset password</button> <button className="btn btn-danger btn-xs" onClick={() => del(u)}>Hapus</button></>}</td></tr>)}
    </tbody></table></div>
    {badgeUser && <Modal title={`Badge · ${badgeUser.username}`} onClose={() => !badgeBusy && setBadgeUser(null)}>
      <p className="muted" style={{ marginBottom: 12, fontSize: 13 }}>Pencapaian otomatis terbuka dari aktivitas. Admin dapat memberi badge khusus tanpa mengubah progress.</p>
      <div className="admin-badge-list">{getUserBadges(badgeUser, d).map(badge => <div className="admin-badge-item" key={badge.id}>
        <BadgeMark badge={badge} />
        <div className="admin-badge-info"><b>{badge.name}</b><span>{badge.description}</span><small>{badge.unit === 'rupiah' ? `Rp${badge.progress.toLocaleString('id-ID')} / Rp${badge.threshold.toLocaleString('id-ID')}` : `${badge.progress} / ${badge.threshold} ${badge.unit}`} · {badge.manuallyAwarded ? 'Diberikan admin' : badge.earned ? 'Terbuka otomatis' : 'Terkunci'}</small></div>
        <button type="button" className={`btn btn-xs ${badge.manuallyAwarded ? 'btn-danger' : 'btn-soft'}`} disabled={badgeBusy === badge.id} onClick={() => setBadge(badge, !badge.manuallyAwarded)}>{badgeBusy === badge.id ? '...' : badge.manuallyAwarded ? 'Cabut' : 'Berikan'}</button>
      </div>)}</div>
    </Modal>}
    {acts && <Modal title={'Aktivitas ' + acts.username} onClose={() => setActs(null)}>{d.activity.filter(a => a.userId === acts.id).map(a => <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, borderBottom: '1px solid var(--line)', padding: '8px 0' }}><span>{a.text}</span><span className="muted" style={{ whiteSpace: 'nowrap', fontSize: 13 }}>{fmtDT(a.at)}</span></div>)}{!d.activity.some(a => a.userId === acts.id) && <p className="muted">Belum ada aktivitas</p>}</Modal>}
    {pw && <Modal title="Password baru" onClose={() => setPw(null)}><p>Kirim password ini ke {pw.username} lalu minta ia menggantinya di halaman profil.</p><div className="code-box" style={{ margin: '14px 0', fontSize: 20, textAlign: 'center' }}>{pw.password}</div>{pw.phone && <a className="btn btn-blue btn-block" target="_blank" rel="noopener" href={waLink(pw.phone, `Halo ${pw.username}, password baru akun Sobat Premium kamu: ${pw.password}`)}>Kirim via WhatsApp</a>}</Modal>}
  </>;
}
function BadgeAdmin({ d, reload, head }) {
  const [busy, setBusy] = useState('');
  useEffect(() => { const timer = setInterval(reload, 12_000); return () => clearInterval(timer); }, [reload]);
  const claims = [...(d.badgeClaims || [])].sort((a, b) => (a.status === 'pending' ? -1 : b.status === 'pending' ? 1 : 0) || b.createdAt - a.createdAt);
  const review = async (claim, decision) => {
    setBusy(claim.id);
    try { await api('/api/admin/badge-claims', { method: 'PUT', body: { claimId: claim.id, decision } }); toast(decision === 'approved' ? 'Tugas disetujui; badge terbuka.' : 'Pengajuan tugas ditolak.', 'ok'); reload(); }
    catch (error) { toast(error.message, 'err'); }
    finally { setBusy(''); }
  };
  return <>
    <CrudSection cfg={configs(d).badge} items={d.badges || []} reload={reload} head={head} />
    <section className="panel badge-claims-panel">
      <div className="badge-progress-heading"><div><h3 className="h3">Tugas customer</h3><p className="muted">Daftar diperbarui otomatis tiap 12 detik.</p></div><b className="badge-count">{claims.filter(claim => claim.status === 'pending').length} menunggu</b></div>
      {claims.length ? <div className="badge-claim-list">{claims.map(claim => {
        const badge = (d.badges || []).find(item => item.id === claim.badgeId), user = d.users.find(item => item.id === claim.userId);
        return <article className="badge-claim-row" key={claim.id}>
          <div className="badge-claim-details"><b>{user?.username || 'Akun dihapus'} · {badge?.name || 'Badge dihapus'}</b><span>{user?.email || '—'} · {fmtDT(claim.createdAt)}</span><a href={claim.proof} target="_blank" rel="noopener noreferrer" className="link-blue" style={{ overflowWrap: 'anywhere' }}>Buka bukti tugas ↗</a></div>
          <span className={'chip ' + (claim.status === 'approved' ? 'green' : claim.status === 'rejected' ? 'gray' : 'yellow')}>{claim.status === 'approved' ? 'Disetujui' : claim.status === 'rejected' ? 'Ditolak' : 'Menunggu'}</span>
          {claim.status === 'pending' && <div className="badge-claim-actions"><button type="button" className="btn btn-blue btn-xs" disabled={busy === claim.id} onClick={() => review(claim, 'approved')}>{busy === claim.id ? '...' : 'Setujui'}</button><button type="button" className="btn btn-soft btn-xs" disabled={busy === claim.id} onClick={() => review(claim, 'rejected')}>Tolak</button></div>}
        </article>;
      })}</div> : <p className="empty">Belum ada pengajuan tugas.</p>}
    </section>
  </>;
}
function OrderCard({ o, d, reload, onDelete }) {
  const u = d.users.find(x => x.id === o.userId) || { username: '(user dihapus)', email: '-', phone: '' };
  const [st, setSt] = useState(o.status), [note, setNote] = useState(o.adminNote || ''), [cm, setCm] = useState(''), [busy, setBusy] = useState(false);
  const call = async (b, msg) => { setBusy(true); try { const r = await api(`/api/admin/orders/${o.id}`, { method: 'PUT', body: b }); toast(msg || (r.status ? 'Status: ' + r.status : 'Tersimpan'), 'ok'); setCm(''); reload(); } catch (e) { toast(e.message, 'err'); } setBusy(false); };
  return <article className="order">
    <div className="oh"><span className="oid">{o.id}</span><span className="odate">{fmtDT(o.createdAt)}</span><span className={`sbadge s-${o.status}`}>{STATUS[o.status]}</span>{o.cancel === 'diajukan' && <span className="chip red">Minta batal</span>}{o.preorder && <span className="chip yellow">Pre-Order</span>}</div>
    <div className="info">Akun: {u.username} · {u.email} · HP: {u.phone || '-'}</div>
    <div className="items">{o.items.map(i => <span key={i.pid}>{i.title} × {i.qty} — {rp(i.price * i.qty)}</span>)}</div>
    <div className="tot">Total: {rp(o.total)}</div>
    {o.payment && <div className="muted" style={{ fontSize: 13 }}>TRX {o.payment.trx_id} · {o.payment.status} · {rp(o.payment.amount)}</div>}
    {o.comments.length > 0 && <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>{o.comments.map((c, i) => <div key={i} style={{ background: c.by === 'admin' ? 'var(--blue-l)' : '#fff', border: c.by === 'admin' ? 0 : '1px solid var(--line)', padding: '8px 12px', borderRadius: 12, fontSize: 13.5 }}><b>{c.by === 'admin' ? 'Admin' : 'Pembeli'}</b> · <span className="muted">{fmtDT(c.at)}</span><br />{c.text}</div>)}</div>}
    <div className="grid-2" style={{ marginTop: 14 }}><div className="field"><label>Status</label><select className="select" value={st} onChange={e => setSt(e.target.value)}>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div><div className="field"><label>Balasan untuk pembeli</label><input className="input" placeholder="Opsional" value={cm} onChange={e => setCm(e.target.value)} /></div></div>
    <div className="field" style={{ marginTop: 12 }}><label>Catatan admin (detail akun / instruksi, tampil di pesanan pembeli)</label><textarea className="textarea" style={{ minHeight: 90 }} value={note} onChange={e => setNote(e.target.value)} /></div>
    <div className="tools"><button className="btn btn-blue btn-sm" disabled={busy} onClick={() => call({ status: st, adminNote: note, comment: cm }, 'Order disimpan')}>Simpan</button>
      {u.phone && <a className="btn btn-soft btn-sm" target="_blank" rel="noopener" href={waLink(u.phone, `Halo ${u.username}, pesanan #${o.id.slice(0, 8)} di Sobat Premium: ${STATUS[st]}.\n${note ? 'Detail: ' + note + '\n' : ''}Cek di halaman Status Pemesanan.`)}>Kirim ke WA pembeli</a>}
      {o.payment && !o.paidAt && <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => call({ action: 'check' })}>Cek pembayaran</button>}
      {!o.paidAt && o.status === 'belum_bayar' && <button className="btn btn-soft btn-sm" disabled={busy} onClick={async () => (await confirmBox('Tandai order ini lunas tanpa verifikasi QRIS?', 'Tandai lunas', false)) && call({ action: 'markPaid' }, 'Ditandai lunas')}>Tandai lunas manual</button>}
      {o.paidAt && <Link className="btn btn-soft btn-sm" href={`/struk/${o.id}`}>Struk</Link>}
      {o.cancel === 'diajukan' && <><button className="btn btn-danger btn-sm" onClick={() => call({ action: 'approveCancel' }, 'Pembatalan disetujui')}>Setujui batal</button><button className="btn btn-soft btn-sm" onClick={() => call({ action: 'rejectCancel' }, 'Pembatalan ditolak')}>Tolak batal</button></>}
      <button className="btn btn-danger btn-sm" onClick={() => onDelete(o)}>Hapus order</button>
    </div></article>;
}
function Orders({ d, reload, head }) {
  const [f, setF] = useState('semua'), [deleting, setDeleting] = useState(null), [deletePassword, setDeletePassword] = useState(''), [deleteBusy, setDeleteBusy] = useState(false), [deleteClosing, setDeleteClosing] = useState(false);
  const closeDelete = force => { if ((deleteBusy && !force) || deleteClosing) return; setDeleteClosing(true); window.setTimeout(() => { setDeleting(null); setDeletePassword(''); setDeleteClosing(false); }, 260); };
  const removeOrder = async e => {
    e.preventDefault(); setDeleteBusy(true);
    try { await api(`/api/admin/orders/${deleting.id}`, { method: 'DELETE', body: { password: deletePassword } }); toast('Order dihapus', 'ok'); reload(); setDeleteBusy(false); closeDelete(true); }
    catch (er) { toast(er.message, 'err'); setDeleteBusy(false); }
  };
  const filters = [['semua', 'Semua'], ['belum_bayar', STATUS.belum_bayar], ['diproses', STATUS.diproses], ['sudah_bayar', 'Sudah Bayar'], ['dibatalkan', STATUS.dibatalkan], ['kedaluwarsa', STATUS.kedaluwarsa], ['batal', 'Minta batal']];
  const list = d.orders.filter(o => f === 'semua' || (f === 'batal' ? o.cancel === 'diajukan' : f === 'sudah_bayar' ? !!o.paidAt || o.status === f : f === 'diproses' ? o.status === f && o.cancel !== 'diajukan' : o.status === f));
  return <>{head('Order')}<div className="tabs">{filters.map(([k, l]) => <button key={k} className={'tab' + (k === f ? ' on' : '')} onClick={() => setF(k)}>{l}</button>)}</div>
    {list.length ? list.map(o => <OrderCard key={o.id + o.status + (o.adminNote || '').length + o.comments.length + o.cancel} o={o} d={d} reload={reload} onDelete={order => { setDeleting(order); setDeletePassword(''); }} />) : <div className="panel empty" style={{ marginTop: 14 }}>Tidak ada order</div>}
    {deleting && <Modal title="Hapus order?" className={'order-delete-modal' + (deleteClosing ? ' closing' : '')} onClose={() => closeDelete()}><p>Masukkan password konfirmasi untuk menghapus order <b>{deleting.id}</b> secara permanen.</p><form onSubmit={removeOrder} className="form-stack" style={{ marginTop: 14 }}><input className="input" type="password" autoComplete="current-password" placeholder="Password konfirmasi" value={deletePassword} onChange={e => setDeletePassword(e.target.value)} required disabled={deleteBusy || deleteClosing} /><div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button type="button" className="btn btn-soft btn-sm" onClick={() => closeDelete()} disabled={deleteBusy || deleteClosing}>Batal</button><button className="btn btn-danger btn-sm" disabled={deleteBusy || deleteClosing || !deletePassword}>{deleteBusy ? 'Menghapus...' : 'Hapus permanen'}</button></div></form></Modal>}
  </>;
}
function Testi({ d, reload, head }) {
  const [edit, setEdit] = useState(null), [likes, setLikes] = useState(0), [views, setViews] = useState(0), [productId, setProductId] = useState(''), [commentName, setCommentName] = useState(''), [commentUserId, setCommentUserId] = useState(''), [commentText, setCommentText] = useState(''), [busy, setBusy] = useState(false), [commentBusy, setCommentBusy] = useState(false);
  const editor = useRef(null);
  const act = async (t, m) => { if (m === 'DELETE' && !await confirmBox('Hapus testimoni ini beserta komentarnya?', 'Hapus')) return; await api(`/api/admin/testimonials/${t.id}`, { method: m }); toast('Testimoni diperbarui', 'ok'); reload(); };
  const openEdit = t => { setEdit(t); setLikes(t.likesCount ?? t.likes?.length ?? 0); setViews(t.views || 0); setProductId(t.productId || ''); setCommentName(''); setCommentUserId(''); setCommentText(''); };
  const saveEdit = async () => {
    setBusy(true);
    try { await api(`/api/admin/testimonials/${edit.id}`, { method: 'PUT', body: { edit: true, html: editor.current.get(), likes, views, productId } }); toast('Testimoni diperbarui', 'ok'); setEdit(null); reload(); }
    catch (e) { toast(e.message, 'err'); }
    setBusy(false);
  };
  const addComment = async e => {
    e.preventDefault(); setCommentBusy(true);
    try { await api(`/api/admin/testimonials/${edit.id}/comments`, { method: 'POST', body: { name: commentName, userId: commentUserId, text: commentText } }); toast('Komentar ditambahkan', 'ok'); setCommentName(''); setCommentUserId(''); setCommentText(''); await reload(); }
    catch (e) { toast(e.message, 'err'); }
    setCommentBusy(false);
  };
  const deleteComment = async comment => {
    if (!await confirmBox('Hapus komentar ini?', 'Hapus')) return;
    try { await api(`/api/admin/testimonials/${edit.id}/comments?commentId=${encodeURIComponent(comment.id)}`, { method: 'DELETE' }); toast('Komentar dihapus', 'ok'); reload(); }
    catch (e) { toast(e.message, 'err'); }
  };
  const editComments = edit ? d.comments.filter(c => c.tid === edit.id) : [];
  return <>{head('Testimoni')}<div className="tbl-wrap"><table className="tbl"><thead><tr><th>Pengirim</th><th>Isi</th><th>Foto</th><th>Reaksi</th><th>Komentar</th><th>Status</th><th /></tr></thead><tbody>
    {d.testimonials.map(t => <tr key={t.id}><td><b>{d.users.find(u => u.id === t.userId)?.username || t.name}</b><br /><span className="muted">{fmtD(t.createdAt)}{t.rating ? ' · ' + t.rating + '/5' : ''}</span></td><td style={{ maxWidth: 300 }}>{plain(t.html).slice(0, 120)}<br /><span className="muted" style={{ fontSize: 12 }}>{d.products.find(p => p.id === t.productId)?.title || 'Tanpa produk'}</span></td>
      <td>{t.photos?.length ? <div style={{ display: 'flex', gap: 4 }}>{t.photos.slice(0, 3).map(p => <img key={p} src={p} alt="" style={{ width: 40, height: 40, borderRadius: 10, objectFit: 'cover' }} />)}</div> : '-'}</td><td>{t.likesCount ?? t.likes?.length ?? 0} suka · {t.dislikes?.length || 0} tidak · {t.views || 0} tampilan</td><td><Link className="link-blue" href={`/testimoni/${t.id}`}>{d.comments.filter(c => c.tid === t.id).length} komentar</Link></td>
      <td>{t.status === 'tampil' ? <span className="chip green">Tampil</span> : <span className="chip gray">Disembunyikan</span>}</td><td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}><button className="btn btn-soft btn-xs" onClick={() => openEdit(t)}>Edit</button> <button className="btn btn-soft btn-xs" onClick={() => act(t, 'PUT')}>{t.status === 'tampil' ? 'Sembunyikan' : 'Tampilkan'}</button> <button className="btn btn-danger btn-xs" onClick={() => act(t, 'DELETE')}>Hapus</button></td></tr>)}
    {!d.testimonials.length && <tr><td colSpan="7" className="empty">Belum ada testimoni</td></tr>}</tbody></table></div>
    {edit && <Modal title="Edit Testimoni" wide onClose={() => setEdit(null)}><div className="form-stack"><div className="field"><span className="lbl">Pesan testimoni</span><RichEditor ref={editor} initial={edit.html} /></div><div className="grid-2"><div className="field"><label htmlFor="testi-likes">Jumlah suka</label><input className="input" id="testi-likes" type="number" min="0" max="1000000" value={likes} onChange={e => setLikes(e.target.value)} /></div><div className="field"><label htmlFor="testi-views">Jumlah tampilan</label><input className="input" id="testi-views" type="number" min="0" max="1000000" value={views} onChange={e => setViews(e.target.value)} /></div></div><div className="field"><label htmlFor="testi-product">Produk terkait</label><select className="select" id="testi-product" value={productId} onChange={e => setProductId(e.target.value)}><option value="">Tanpa produk</option>{d.products.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div><div className="admin-comment-manager"><b>Komentar ({editComments.length})</b>{editComments.length ? <div className="admin-comment-list">{editComments.map(c => <div className="admin-comment-row" key={c.id}><div><b>{c.name || d.users.find(u => u.id === c.userId)?.username || 'Pengguna'}</b><p>{c.text}</p></div><button type="button" className="btn btn-danger btn-xs" onClick={() => deleteComment(c)}>Hapus</button></div>)}</div> : <p className="muted">Belum ada komentar.</p>}<form onSubmit={addComment} className="form-stack"><div className="grid-2"><div className="field"><label htmlFor="admin-comment-name">Nama pengomentar</label><input className="input" id="admin-comment-name" value={commentName} onChange={e => setCommentName(e.target.value)} maxLength={60} required /></div><div className="field"><label htmlFor="admin-comment-user">Akun terkait (opsional)</label><select className="select" id="admin-comment-user" value={commentUserId} onChange={e => setCommentUserId(e.target.value)}><option value="">Tanpa akun</option>{d.users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}</select></div></div><div className="field"><label htmlFor="admin-comment-text">Komentar baru</label><textarea className="textarea" id="admin-comment-text" maxLength={400} value={commentText} onChange={e => setCommentText(e.target.value)} required /></div><div><button className="btn btn-blue btn-sm" disabled={commentBusy}>{commentBusy ? 'Menambahkan...' : 'Tambah komentar'}</button></div></form></div><div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}><button className="btn btn-soft" onClick={() => setEdit(null)}>Batal</button><button className="btn btn-blue" disabled={busy} onClick={saveEdit}>{busy ? 'Menyimpan...' : 'Simpan perubahan'}</button></div></div></Modal>}
  </>;
}
function Privacy({ d, head }) {
  const ed = useRef(null);
  const [preview, setPreview] = useState(null);
  const save = async () => { try { await api('/api/admin/site', { method: 'PUT', body: { privacy: ed.current.get() } }); toast('Kebijakan privasi disimpan', 'ok'); } catch (e) { toast(e.message, 'err'); } };
  return <>{head('Kebijakan Privasi', <><button type="button" className="btn btn-soft btn-sm" onClick={() => setPreview(ed.current.get())}>Pratinjau</button><Link className="btn btn-soft btn-sm" href="/privasi" target="_blank">Lihat halaman</Link></>)}<RichEditor ref={ed} initial={d.privacy} allowImages /><div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}><button className="btn btn-blue" onClick={save}>Simpan konten</button></div>{preview !== null && <Modal title="Pratinjau Kebijakan Privasi" wide onClose={() => setPreview(null)}><div className="rich" dangerouslySetInnerHTML={{ __html: preview }} /></Modal>}</>;
}
function AutoStock({ d, head, reload }) {
  const firstProduct = d.products[0]?.id || '';
  const [productId, setProductId] = useState(firstProduct);
  const [text, setText] = useState(() => (d.autoStocks?.[firstProduct] || []).join('\n'));
  const [busy, setBusy] = useState(false);
  const enabled = Object.hasOwn(d.autoStocks || {}, productId);
  const remaining = enabled ? d.autoStocks[productId].length : 0;
  const product = d.products.find(item => item.id === productId);
  const manualStock = product?.stock || 0, totalStock = product ? availableStock(d, product) : 0;
  useEffect(() => { setText((d.autoStocks?.[productId] || []).join('\n')); }, [d.autoStocks, productId]);
  const save = async e => {
    e.preventDefault(); setBusy(true);
    try { await api('/api/admin/auto-stock', { method: 'PUT', body: { productId, text } }); toast('Stok otomatis disimpan', 'ok'); await reload(); }
    catch (error) { toast(error.message, 'err'); }
    finally { setBusy(false); }
  };
  const disable = async () => {
    if (!await confirmBox('Sisa teks stok akan dihapus dan diubah menjadi jumlah stok angka. Lanjutkan?', 'Matikan stok otomatis')) return;
    setBusy(true);
    try { await api('/api/admin/auto-stock', { method: 'PUT', body: { productId, enabled: false } }); toast('Stok otomatis dimatikan', 'ok'); await reload(); }
    catch (error) { toast(error.message, 'err'); }
    finally { setBusy(false); }
  };
  return <>{head('Stok Otomatis')}<form className="panel form-stack" onSubmit={save}>
    <div className="field"><label htmlFor="auto-stock-product">Produk</label><select className="select" id="auto-stock-product" value={productId} onChange={e => setProductId(e.target.value)}>{d.products.map(product => <option key={product.id} value={product.id}>{product.title}</option>)}</select></div>
    {productId ? <><div className="field"><label htmlFor="auto-stock-lines">Teks stok, satu stok per baris</label><textarea className="textarea" id="auto-stock-lines" rows={12} value={text} onChange={e => setText(e.target.value)} placeholder={'akun@email.com | kata sandi\nakun2@email.com | kata sandi2'} /></div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}><button type="submit" className="btn btn-blue" disabled={busy}>{busy ? 'Menyimpan...' : 'Simpan stok'}</button>{enabled && <button type="button" className="btn btn-ghost" disabled={busy} onClick={disable}>Matikan stok otomatis</button>}</div>
    </> : <p className="empty">Belum ada produk. Tambahkan produk terlebih dahulu.</p>}
  </form></>;
}
function Photos({ d, head, reload }) {
  const [busy, setBusy] = useState('');
  const [selected, setSelected] = useState({});
  const avatars = allProfileAvatars(d.avatarCatalog || []);
  const save = async u => {
    const src = selected[u.id] || u.avatar || PROFILE_AVATARS[0];
    setBusy(u.id);
    try {
      await api(`/api/admin/users/${u.id}`, { method: 'PUT', body: { action: 'avatar', src } });
      toast('Foto profil diperbarui', 'ok'); setSelected(x => ({ ...x, [u.id]: src })); reload();
    } catch (e) { toast(e.message, 'err'); }
    finally { setBusy(''); }
  };
  return <>{head('Foto Profil')}<div className="grid-all">{d.users.map(u => {
    const current = u.avatar || PROFILE_AVATARS[0];
    const avatar = selected[u.id] || current;
    return <div key={u.id} className="card" style={{ padding: 18, alignItems: 'center', textAlign: 'center', gap: 10 }}><img src={avatar} alt={`Foto profil ${u.username}`} style={{ width: 110, height: 110, borderRadius: 30, objectFit: 'cover', background: 'var(--teal)' }} /><b>{u.username}</b><span className="muted" style={{ fontSize: 13 }}>{u.email}</span><div className="avatar-options" style={{ width: '100%', gap: 4 }} aria-label={`Pilih foto profil ${u.username}`}>
      {avatars.map((src, i) => <button key={src} type="button" className={'avatar-option' + (avatar === src ? ' selected' : '')} onClick={() => setSelected(x => ({ ...x, [u.id]: src }))} aria-label={`Pilih foto profil ${i + 1}`} aria-pressed={avatar === src}><img src={src} alt="" /></button>)}
    </div><button className="btn btn-blue btn-xs" disabled={!!busy || avatar === u.avatar} onClick={() => save(u)}>{busy === u.id ? 'Menyimpan...' : 'Simpan foto'}</button></div>;
  })}</div></>;
}
function Homepage({ d, reload, head }) {
  const [h, setH] = useState(() => structuredClone(d.home)), [s, setS] = useState({ menuLabel: d.settings.menuLabel });
  const set = (path, v) => setH(x => { const y = structuredClone(x); const ks = path.split('.'); let o = y; ks.slice(0, -1).forEach(k => o = o[k] ||= {}); o[ks.at(-1)] = v; return y; });
  const paymentMarks = Array.isArray(h.paymentMarks) ? h.paymentMarks : [];
  const categories = [...new Set(['App Premium', 'Streaming', 'Kerja', 'Belajar', ...d.products.map(product => product.category).filter(Boolean)])];
  const setPaymentMark = (index, key, value) => set('paymentMarks', paymentMarks.map((mark, i) => i === index ? { ...mark, [key]: value } : mark));
  const setCategoryIcon = (category, media) => set('categoryIcons', { ...(h.categoryIcons || {}), [category]: media });
  const addPaymentMark = () => set('paymentMarks', [...paymentMarks, { id: crypto.randomUUID(), name: '', media: null }].slice(0, 8));
  const removePaymentMark = index => { if (paymentMarks.length <= 3) return; set('paymentMarks', paymentMarks.filter((_, i) => i !== index)); };
  const save = async e => { e?.preventDefault(); try { await api('/api/admin/site', { method: 'PUT', body: { home: h, settings: { menuLabel: s.menuLabel } } }); toast('Homepage disimpan', 'ok'); reload(); } catch (er) { toast(er.message, 'err'); } };
  const inp = (p, l, max) => <div className="field"><label>{l}</label><input className="input" maxLength={max} value={p.split('.').reduce((o, k) => o?.[k], h) ?? ''} onChange={e => set(p, e.target.value)} /></div>;
  return <>{head('Homepage', <Link className="btn btn-soft btn-sm" href="/" target="_blank">Lihat beranda</Link>)}
    <form onSubmit={save} className="form-stack">
      <div className="panel" style={{ margin: 0 }}><h3 className="h3" style={{ marginBottom: 8 }}>Ikon kategori beranda</h3><p className="muted" style={{ fontSize: 13, margin: '0 0 12px' }}>Unggah gambar untuk mengganti ikon kategori di bawah hero. Kosongkan gambar untuk memakai ikon bawaan.</p><div className="grid-2">{categories.map(category => <MediaField key={category} label={`Ikon ${category}`} value={h.categoryIcons?.[category]} onChange={media => setCategoryIcon(category, media)} accept="image/*" />)}</div></div>
      <div className="panel" style={{ margin: 0 }}><h3 className="h3">Koin hero</h3><p className="muted" style={{ fontSize: 13.5, margin: '6px 0 12px' }}>Sisi depan tampil di lingkaran hero. Saat kursor diarahkan atau koin diklik, koin berputar seperti uang logam ke sisi belakang, lalu kembali. Koin juga berputar otomatis setiap beberapa detik.</p>
        <div className="grid-2"><MediaField label="Sisi depan (video/foto)" value={h.coin?.front} onChange={v => set('coin.front', v)} /><MediaField label="Sisi belakang (logo)" value={h.coin?.back} onChange={v => set('coin.back', v)} accept="image/*" />
          <div className="field"><label>Flip otomatis setiap (detik)</label><input className="input" type="number" min="3" max="60" value={h.coin?.interval ?? 10} onChange={e => set('coin.interval', +e.target.value)} /></div>
          {inp('coin.label', 'Teks tombol putih di bawah koin', 40)}{inp('coin.link', 'Link tombol (/produk)', 200)}
          <div className="field"><label>Label kecil di menu hamburger</label><input className="input" maxLength={60} value={s.menuLabel || ''} onChange={e => setS({ menuLabel: e.target.value })} /></div></div></div>
      <div className="panel" style={{ margin: 0 }}><h3 className="h3" style={{ marginBottom: 14 }}>Teks hero</h3><div className="grid-2">{inp('headline', 'Headline besar', 40)}{inp('red', 'Sub headline (merah)', 40)}<div className="field" style={{ gridColumn: '1/-1' }}><label>Tagline</label><textarea className="textarea" value={h.tagline} onChange={e => set('tagline', e.target.value)} /></div></div></div>
      <div className="panel" style={{ margin: 0 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}><h3 className="h3">Logo pembayaran di hero</h3><button type="button" className="btn btn-soft btn-sm" disabled={paymentMarks.length >= 8} onClick={addPaymentMark}>Tambah logo</button></div><p className="muted" style={{ fontSize: 13, margin: '0 0 12px' }}>Minimal 3 slot, maksimal 8. Atur lebar tiap logo 48–220 px; portrait membatasi maksimal 110 px.</p><div className="payment-mark-editor">{paymentMarks.map((mark, index) => <div className="payment-mark-row" key={mark.id || index}><div className="field"><label>Nama / alt teks</label><input className="input" maxLength={40} value={mark.name || ''} onChange={e => setPaymentMark(index, 'name', e.target.value)} /></div><MediaField label={`Gambar logo ${index + 1}`} value={mark.media} onChange={media => setPaymentMark(index, 'media', media)} accept="image/*" /><div className="field"><label>Lebar logo: {mark.width || 132} px</label><input type="range" min="48" max="220" step="2" value={mark.width || 132} onChange={e => setPaymentMark(index, 'width', Number(e.target.value))} aria-label={`Lebar logo ${index + 1}`} /></div>{paymentMarks.length > 3 && <button type="button" className="btn btn-danger btn-xs" onClick={() => removePaymentMark(index)}>Hapus slot</button>}</div>)}</div></div>
      <div className="panel" style={{ margin: 0 }}><h3 className="h3" style={{ marginBottom: 14 }}>Popup iklan</h3><div className="grid-2">
        <label className="check" style={{ gridColumn: '1/-1' }}><input type="checkbox" checked={!!h.popup?.active} onChange={e => set('popup.active', e.target.checked)} /> Tampilkan popup saat pengunjung membuka beranda</label>
        {inp('popup.title', 'Judul popup', 80)}{inp('popup.button', 'Teks tombol', 40)}<div className="field" style={{ gridColumn: '1/-1' }}><label>Isi popup</label><textarea className="textarea" value={h.popup?.text || ''} onChange={e => set('popup.text', e.target.value)} /></div>{inp('popup.link', 'Link tombol (/produk atau https://)', 200)}
        <MediaField label="Gambar / video popup" value={h.popup?.media} onChange={v => set('popup.media', v)} /></div></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}><button type="button" className="btn btn-soft" onClick={async () => { await save(); try { sessionStorage.removeItem('sp_popup'); } catch { } window.open('/', '_blank'); }}>Simpan &amp; tes popup</button><button className="btn btn-blue">Simpan homepage</button></div>
    </form></>;
}
function Payment({ d, reload, head }) {
  const [s, setS] = useState(() => ({ ...d.settings })); const router = useRouter();
  const [firebaseProjects, setFirebaseProjects] = useState(() => d.firestoreProjects || []), [firebaseProcess, setFirebaseProcess] = useState('idle');
  useEffect(() => { setFirebaseProjects(d.firestoreProjects || []); }, [d.firestoreProjects]);
  const set = k => e => setS(x => ({ ...x, [k]: e.target.type === 'number' ? +e.target.value : e.target.value }));
  const save = async e => { e.preventDefault(); try { await api('/api/admin/site', { method: 'PUT', body: { settings: s } }); toast('Pengaturan disimpan', 'ok'); reload(); } catch (er) { toast(er.message, 'err'); } };
  const test = async () => { try { const r = await api('/api/admin/notify-test', { method: 'POST' }); toast('Hasil: ' + JSON.stringify(r.result), 'ok'); reload(); } catch (e) { toast(e.message, 'err'); } };
  const reset = async () => { if (!await confirmBox('Semua data akan dihapus dan diganti data awal. Lanjutkan?', 'Reset')) return; await api('/api/admin/reset', { method: 'POST' }); toast('Data direset. Masuk lagi dengan akun admin awal.'); router.push('/login'); router.refresh(); };
  const processFirebase = async () => {
    setFirebaseProcess('processing');
    try {
      const result = await api('/api/admin/firestore/process', { method: 'POST' });
      setFirebaseProjects(result.projects || []);
      setFirebaseProcess(result.outcome || 'partial');
      const messages = {
        synced: 'Firebase 1 dan semua replika yang tersedia sudah disinkronkan.',
        partial: 'Sebagian Firebase belum siap; proyek yang sehat tetap dipakai.',
        'primary-quota': 'Firebase 1 menolak karena kuota; dialihkan hanya ke replika yang sudah tersinkron.',
        blocked: 'Tidak ada replika tersinkron yang aman untuk dialihkan.',
        'source-empty': 'Firebase 1 belum berisi data sumber.',
        local: 'Penyimpanan bukan Firestore.'
      };
      toast(messages[result.outcome] || messages.partial, result.outcome === 'synced' ? 'ok' : 'err');
    } catch (error) {
      setFirebaseProcess('rejected');
      toast(error.message, 'err');
    }
  };
  const E = ({ k, l }) => <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span className={'env-dot' + (d.env[k] ? ' on' : '')} />{l}: <b>{d.env[k] ? 'terpasang' : 'belum diisi'}</b></div>;
  const hook = typeof window !== 'undefined' ? location.origin + '/api/webhook/kipay' : '/api/webhook/kipay';
  const F = (k, l, type = 'text') => <div className="field"><label>{l}</label><input className="input" type={type} value={s[k] ?? ''} onChange={set(k)} /></div>;
  const projectStatus = p => !p.configured ? 'Belum dikonfigurasi' : p.detail ? 'Perlu diperiksa' : p.status === 'belum_ada_data' ? 'Belum ada data' : p.status === 'kuota_terdeteksi' ? 'Ditolak: kuota penuh' : p.status === 'perlu_sinkronisasi' ? 'Menunggu sinkronisasi' : p.active ? 'Aktif' : 'Tersinkron';
  const projectState = p => !p.configured ? 'missing' : firebaseProcess === 'processing' ? 'processing' : p.status === 'kuota_terdeteksi' ? 'quota' : p.status === 'perlu_sinkronisasi' ? 'pending' : p.active ? 'active' : 'ready';
  const projectLabel = p => !p.configured ? projectStatus(p) : firebaseProcess === 'processing' ? 'Memproses...' : projectStatus(p);
  return <>{head('Pembayaran & Notifikasi')}
    <div className="panel" style={{ margin: '0 0 16px' }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}><h3 className="h3">{d.store === 'supabase' ? 'Status Supabase' : 'Status Firebase'}</h3>
      {d.store !== 'supabase' && <button type="button" className="btn btn-sm firebase-process" data-state={firebaseProcess === 'processing' ? 'processing' : firebaseProcess === 'rejected' || firebaseProcess === 'blocked' || firebaseProcess === 'primary-quota' ? 'rejected' : 'idle'} onClick={processFirebase} disabled={firebaseProcess === 'processing'}><span className={firebaseProcess === 'processing' ? 'firebase-spinner' : ''} aria-hidden="true">{firebaseProcess === 'processing' ? '' : '↻'}</span>{firebaseProcess === 'processing' ? 'Memproses Firebase...' : 'Sinkronkan & aktifkan Firebase 1'}</button>}</div>
      <p className="muted" style={{ fontSize: 14, margin: '6px 0 12px' }}>{d.store === 'supabase' ? 'Supabase menjadi database utama. Snapshot data transaksi disimpan secara atomik dan unggahan memakai bucket privat.' : 'Saat kuota Firebase 1 pulih, klik tombol untuk menyalin data terbaru ke replika dan mengaktifkan Firebase 1 kembali. Jika operasi ditolak karena kuota, sistem otomatis beralih ke replika tersinkron dan mencoba lagi setiap 5 menit.'}</p>
      <div className="grid-2">{firebaseProjects.map(p => <div key={p.role} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{p.label}</b><span className="firebase-state" data-state={projectState(p)}><span className="firebase-state-icon" aria-hidden="true">{projectState(p) === 'active' ? '✓' : projectState(p) === 'quota' ? '!' : projectState(p) === 'processing' ? '↻' : '•'}</span>{projectLabel(p)}</span></div>
        <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>Project ID: {p.projectId || '-'}</div>
        <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{d.store === 'supabase' ? p.detail || (p.status === 'aktif' ? 'Koneksi siap; snapshot aplikasi ditemukan.' : 'Koneksi tersedia; snapshot data belum ada.') : p.status === 'kuota_terdeteksi' ? 'Kuota: 100% (Firestore menolak operasi)' : 'Pemakaian kuota: tidak tersedia · Reset: tidak diketahui'}</div>
      </div>)}</div>
      {firebaseProcess !== 'idle' && <p className="firebase-process-result" data-state={firebaseProcess === 'synced' ? 'success' : firebaseProcess === 'processing' ? 'processing' : 'rejected'} role="status" aria-live="polite">{firebaseProcess === 'synced' ? 'Sinkronisasi selesai.' : firebaseProcess === 'processing' ? 'Memeriksa sumber utama dan menyinkronkan replika...' : 'Proses selesai dengan kendala. Periksa status proyek di atas.'}</p>}
      <div className="notice" style={{ marginTop: 12 }}>{d.store === 'supabase' ? 'Supabase menjadi satu-satunya sumber data aktif. Kunci service-role hanya boleh disimpan di environment server.' : 'Firebase Admin SDK tidak menyediakan pemakaian persentase atau waktu reset, jadi kondisi hampir penuh tidak dapat dipantau otomatis. Status kuota baru diketahui setelah Firestore menolak operasi. Untuk lokal, atur path file service account dan project ID di .env.local; jangan masukkan private key ke halaman admin atau file yang akan di-commit.'}</div>
    </div>
    <div className="panel" style={{ margin: '0 0 16px' }}><h3 className="h3">Status integrasi server</h3>
      <p className="muted" style={{ fontSize: 14, margin: '6px 0 12px' }}>Kunci rahasia dikelola di environment server dan tidak bisa dibaca dari browser. Mode pembayaran: <b>{d.kipayMode === 'live' ? 'KiPay live' : 'KiPay belum dikonfigurasi'}</b> · Database: <b>{d.store === 'supabase' ? 'Supabase' : d.store === 'firestore' ? 'Firebase Firestore' : 'File lokal'}</b>.</p>
      <div className="grid-2"><E k="database" l={d.store === 'supabase' ? 'Supabase (SUPABASE_URL + service role)' : 'Firebase Admin (FIREBASE_SERVICE_ACCOUNT)'} /><E k="kipay" l="KIPAY_API_KEY" /><E k="webhook" l="KIPAY_WEBHOOK_SECRET" /><E k="telegram" l="Telegram (TG_BOT_TOKEN, TG_CHAT_ID)" /><E k="whatsapp" l="WhatsApp (FONNTE_TOKEN, WA_TARGET)" /><E k="session" l="SESSION_SECRET" /></div>
      {d.payLink && <div className="notice" style={{ marginTop: 14 }}>Link pembayaran cadangan: <a className="link-blue" href={d.payLink} target="_blank" rel="noopener" style={{ wordBreak: 'break-all' }}>{d.payLink}</a></div>}
      <div className="notice" style={{ marginTop: 14 }}>URL webhook untuk dashboard KiPay: <b style={{ wordBreak: 'break-all' }}>{hook}</b></div>
      <button className="btn btn-soft btn-sm" style={{ marginTop: 12 }} onClick={test}>Kirim notifikasi tes</button></div>
    <form onSubmit={save} className="form-stack">
      <div className="panel" style={{ margin: 0 }}><h3 className="h3" style={{ marginBottom: 14 }}>Toko</h3><div className="grid-2">{F('storeName', 'Nama toko')}{F('waAdmin', 'Nomor WhatsApp admin (62...)')}{F('tax', 'Pajak per transaksi (Rp)', 'number')}{F('expireMin', 'Batas waktu QR demo (menit)', 'number')}</div></div>
      <div className="panel" style={{ margin: 0 }}><h3 className="h3" style={{ marginBottom: 14 }}>Hadiah streak</h3><div className="grid-2">{F('rewardTarget', 'Jumlah pesanan lunas untuk hadiah', 'number')}{F('rewardValue', 'Nilai voucher hadiah (Rp)', 'number')}</div></div>
      <div className="panel" style={{ margin: 0 }}><h3 className="h3" style={{ marginBottom: 14 }}>Struk</h3><div className="grid-2">{F('founder', 'Jabatan penanda tangan')}{F('founderName', 'Nama penanda tangan')}</div></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn btn-blue">Simpan pengaturan</button></div>
    </form>
    <div className="panel"><h3 className="h3">Reset data</h3><p className="muted" style={{ fontSize: 14, margin: '6px 0 12px' }}>Mengembalikan semua produk, user, order, dan pengaturan ke data awal.</p><button className="btn btn-danger" onClick={reset}>Reset semua data</button></div></>;
}
function Preview({ head }) {
  const [w, setW] = useState('100%'), [k, setK] = useState(0);
  return <>{head('Preview', <><div className="dev-toggle">{[['100%', 'Desktop'], ['820px', 'Tablet'], ['390px', 'Potret']].map(([v, l]) => <button key={v} className="btn btn-soft btn-xs" onClick={() => setW(v)}>{l}</button>)}</div><button className="btn btn-blue btn-sm" onClick={() => setK(k + 1)}>Muat ulang</button></>)}
    <div style={{ display: 'flex', justifyContent: 'center' }}><iframe key={k} className="preview-frame" style={{ width: w }} src="/" title="Preview website" /></div></>;
}
