import Link from 'next/link';
import { IMapPin, Starburst } from './Icons';
export default function Footer({ links = [], storeName }) {
  const groups = {}; links.forEach(l => (groups[l.group] ||= []).push(l));
  return (
    <footer className="site" id="footer">
      <div className="wrap">
        <div className="foot-grid">
          <div><img src="/app-icon-192.jpg" alt="" loading="lazy" decoding="async" style={{ width: 84, height: 84, borderRadius: 24, objectFit: 'cover' }} />
            <p style={{ marginTop: 14, maxWidth: 300, opacity: .9 }}>Pilih aplikasi premium buat kuliah, kerja, atau hiburan. Bayar pakai QRIS, lalu cek detailnya di halaman pesanan.</p>
            <Link href="/privasi" style={{ textDecoration: 'underline', marginTop: 10, display: 'inline-block' }}>Kebijakan Privasi &amp; Sertifikasi Layanan</Link></div>
          {Object.entries(groups).map(([g, ls]) => <div key={g}><h4>{g}</h4>{ls.map(l => /^https?:/.test(l.url) ? <a key={l.id} href={l.url} target="_blank" rel="noopener">{l.label}</a> : <Link key={l.id} href={l.url}>{l.label}</Link>)}</div>)}
        </div>
        <div className="foot-big" data-speed="-0.4">Sobat Premium</div>
        <div className="foot-bottom"><span>&copy; {new Date().getFullYear()} {storeName}</span><div className="foot-location"><span className="foot-pin"><IMapPin /></span><span>Universitas Bina Sarana Informatika</span></div></div>
      </div>
      <div className="star" style={{ width: 90, height: 90, right: '6%', top: 40 }}><Starburst /></div>
    </footer>
  );
}
