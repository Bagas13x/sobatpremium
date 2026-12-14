import Link from 'next/link';
import { IMapPin, Starburst } from './Icons';
import { safeLink } from '@/lib/format';

function FooterText({ text, url, className = '' }) {
  const href = safeLink(url, '');
  if (!href) return <span className={className}>{text}</span>;
  const classes = `footer-content-link ${className}`.trim();
  if (/^https?:\/\//i.test(href)) return <a className={classes} href={href} target="_blank" rel="noopener noreferrer">{text}</a>;
  if (/^mailto:/i.test(href)) return <a className={classes} href={href}>{text}</a>;
  return <Link className={classes} href={href}>{text}</Link>;
}

export default function Footer({ links = [], storeName, settings = {} }) {
  const groups = {}; links.forEach(l => (groups[l.group] ||= []).push(l));
  const description = settings.footerDescription ?? 'Pilih aplikasi premium buat kuliah, kerja, atau hiburan. Bayar pakai QRIS, lalu cek detailnya di halaman pesanan.';
  const privacyLabel = settings.footerPrivacyLabel ?? 'Kebijakan Privasi & Sertifikasi Layanan';
  const bigText = settings.footerBigText ?? 'Sobat Premium';
  const copyrightText = settings.footerCopyrightText || storeName;
  const locationText = settings.footerLocationText ?? 'Universitas Bina Sarana Informatika';
  return (
    <footer className="site" id="footer">
      <div className="wrap">
        <div className="foot-grid">
          <div><img src="/app-icon-192.jpg" alt="" loading="lazy" decoding="async" style={{ width: 84, height: 84, borderRadius: 24, objectFit: 'cover' }} />
            <p style={{ marginTop: 14, maxWidth: 300, opacity: .9 }}><FooterText text={description} url={settings.footerDescriptionUrl} /></p>
            <span style={{ marginTop: 10, display: 'inline-block' }}><FooterText text={privacyLabel} url={settings.footerPrivacyUrl ?? '/privasi'} /></span></div>
          {Object.entries(groups).map(([g, ls]) => <div key={g}><h4>{g}</h4>{ls.map(l => /^https?:/.test(l.url) ? <a key={l.id} href={l.url} target="_blank" rel="noopener">{l.label}</a> : <Link key={l.id} href={l.url}>{l.label}</Link>)}</div>)}
        </div>
        <div className="foot-big" data-speed="-0.4"><FooterText text={bigText} url={settings.footerBigUrl} /></div>
        <div className="foot-bottom"><span>&copy; {new Date().getFullYear()} <FooterText text={copyrightText} url={settings.footerCopyrightUrl} /></span><div className="foot-location"><span className="foot-pin"><IMapPin /></span><FooterText text={locationText} url={settings.footerLocationUrl} /></div></div>
      </div>
      <div className="star" style={{ width: 90, height: 90, right: '6%', top: 40 }}><Starburst /></div>
    </footer>
  );
}
