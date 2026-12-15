import Link from 'next/link';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { streakOf } from '@/lib/orders';
import { rp } from '@/lib/format';
import { pubT } from '@/lib/view';
import Split from '@/components/Split';
import HeroCoin from '@/components/HeroCoin';
import { PromoBar, DragRow, Popup } from '@/components/HomeBits';
import { ProductCard, InfoCard } from '@/components/Cards';
import StreakCard from '@/components/StreakCard';
import TestiCard from '@/components/TestiCard';
import { IArrow, CAT_ICONS, STARBURST_HTML } from '@/components/Icons';
import { availableStock } from '@/lib/auto-stock';
import { getUserBadges } from '@/lib/badges';
import BadgeTicker from '@/components/BadgeTicker';
import { mediaDisplaySrc } from '@/lib/media-url';

export const dynamic = 'force-dynamic';
const SUB = { 'App Premium': 'apps', Streaming: 'movie', Kerja: 'work', Belajar: 'study', Musik: 'music' };
const DEFAULT_MARQUEE_LOGOS = ['Sobat Premium', 'Universitas Bina Sarana Informatika', 'Tokko Marketplace', 'YouTube Music', 'Spotify', 'CapCut', 'Canva', 'Bstation']
  .map((name, index) => ({ id: `default-logo-${index}`, name, link: '/produk', media: { type: 'image', src: '/media/logo.webp' } }));
const DOODLE = <svg viewBox="0 0 120 120" fill="none" stroke="#141824" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 70c10-30 30-40 45-25s-5 35 15 40 25-25 25-25" /><path d="M78 20l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#F8D34A" /><circle cx="28" cy="30" r="8" fill="#F2A7CF" /></svg>;

export default async function Home() {
  const d = (await db()), h = d.home, u = await currentUser();
  const visibleProducts = d.products.filter(p => !p.hidden);
  const hero = visibleProducts.find(p => p.hero) || visibleProducts[0];
  const best = [...visibleProducts].sort((a, b) => (b.best - a.best) || (b.sold - a.sold)).slice(0, 6);
  const today = new Date();
  const promos = d.vouchers.filter(v => v.active && !v.ownerId && v.showHome !== false && (!v.productId || visibleProducts.some(p => p.id === v.productId)) && (!v.expires || new Date(v.expires + 'T23:59:59+07:00') >= today) && (!v.quota || v.used < v.quota))
    .map(v => ({ t: 'Pakai kode', o: v.code, a: (v.type === 'percent' ? `hemat ${v.value}%` : `hemat ${rp(v.value)}`) + (v.productId ? ` untuk ${d.products.find(p => p.id === v.productId)?.title || 'produk tertentu'}` : '') }));
  const cats = [...new Set(visibleProducts.map(p => p.category))].slice(0, 5);
  const savedLogos = d.logos.filter(l => l.media?.src);
  const logos = savedLogos.length ? savedLogos : DEFAULT_MARQUEE_LOGOS;
  const paymentMarks = (h.paymentMarks || []).filter(mark => mark.media?.src);
  const row = n => Array.from({ length: Math.max(2, Math.ceil(12 / Math.max(1, logos.length))) * 2 }, () => logos).flat().slice(0, n);
  const streak = u ? streakOf(structuredClone(u)) : null;
  const badgeProgress = getUserBadges(u || { id: '__guest__' }, d);
  const testis = d.testimonials.filter(t => t.status === 'tampil').slice(0, 3);
  const pv = d.vouchers.reduce((m, v) => (m[v.id] = v, m), {});
  return (
    <>
      <section className="hero"><div className="wrap">
        <div className="hero-card">
          <div className="doodle hide-port" style={{ width: 120, right: '4%', top: '6%' }} data-speed="0.6">{DOODLE}</div>
          <div className="hero-grid">
            <div>
              <Split as="h1" className="h1" text={h.headline} />
              <Split as="div" className="sub-red" text={h.red} />
              <p className="tagline">{h.tagline}</p>
              <div className="hero-actions"><Link href="/produk" className="btn btn-blue">Cari layanan favoritmu <IArrow /></Link><Link href="/testimoni" className="btn btn-ghost">Lihat Testimoni Sobat</Link></div>
              {paymentMarks.length > 0 && <div className="hero-meta"><div className="hero-payment-marks" aria-label="Logo pembayaran">{paymentMarks.map(mark => <span className="hero-payment-mark" key={mark.id} title={mark.name || 'Metode pembayaran'} style={{ '--payment-mark-width': `${mark.width || 132}px` }}><img src={mediaDisplaySrc(mark.media.src)} alt={mark.name || 'Metode pembayaran'} referrerPolicy="no-referrer" /></span>)}</div></div>}
            </div>
            <HeroCoin coin={h.coin} hero={hero && { id: hero.id, title: hero.title, price: hero.price, duration: hero.duration, media: hero.media }} />
          </div>
        </div>
        <PromoBar promos={promos} />
        <div className="cats" style={{ gridTemplateColumns: `repeat(${cats.length},1fr)` }}>{cats.map(c => <Link key={c} href={`/produk?k=${encodeURIComponent(c)}`}><span className="ic">{h.categoryIcons?.[c]?.src ? <img src={mediaDisplaySrc(h.categoryIcons[c].src)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : CAT_ICONS[c] || CAT_ICONS['App Premium']}</span>{c}<small>{SUB[c] || 'apps'}</small></Link>)}</div>
      </div></section>

      <section className="section" style={{ paddingTop: 20 }}><div className="wrap">
        <div className="sec-head"><div className="left"><h2 className="h2 split" aria-label="Produk Terbaik"><span className="w"><span className="wi">Produk</span></span> <span className="w"><span className="wi tone">Terbaik</span></span></h2></div><Link className="link-soft" href="/produk">Semua Layanan &gt;</Link></div>
        <div className="grid-p3">{best.map((p, i) => <ProductCard key={p.id} p={{ ...p, stock: availableStock(d, p) }} rank={i + 1} voucher={pv[p.voucherId]?.active ? pv[p.voucherId] : null} />)}</div>
      </div></section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap"><div className="sec-head"><div className="left"><Split className="h2" text="Sobat News" /></div><Link className="link-more" href="/news">Semua Sobat News <IArrow /></Link></div></div>
        <DragRow className="info-row">{d.infos.map((x, i) => <InfoCard key={x.id} x={x} i={i} />)}<div style={{ flex: 'none', width: 'max(0px,calc((100vw - 1240px)/2 - 20px))' }} /></DragRow>
      </section>

      {(logos.length > 0 || badgeProgress.length > 0) && <div className="mq" aria-label="Logo dan badge Sobat">
        {logos.length > 0 && <div className="mq-row">{row(16).map((l, i) => <span key={i} style={{ display: 'contents' }}>
          <Link href={l.link || '/produk'} className="sticker" title={l.name}><span className="tile"><img src={mediaDisplaySrc(l.media.src)} alt={l.name} loading="lazy" referrerPolicy="no-referrer" /></span><span className="lbl">{l.name}</span></Link>
          <span className={'spark' + (i % 2 ? ' pk' : '')} dangerouslySetInnerHTML={{ __html: STARBURST_HTML }} /></span>)}</div>}
        <BadgeTicker badges={badgeProgress} userId={u?.id} />
      </div>}

      <section className="section" style={{ paddingTop: 0 }}><div className="wrap"><StreakCard streak={streak} loggedIn={!!u} target={d.settings.rewardTarget} reward={d.settings.rewardValue} vouchers={d.vouchers} /></div></section>

      <section className="section" style={{ paddingTop: 0 }}><div className="wrap">
        <div className="sec-head"><div className="left"><Split className="h2" text="Testimoni Sobat" /></div><Link className="link-more" href="/testimoni">Semua testimoni <IArrow /></Link></div>
        <div className="grid-testi">{testis.map(t => <TestiCard key={t.id} t={pubT(d, t)} me={u?.id} />)}</div>
      </div></section>
      <Popup p={h.popup} />
    </>
  );
}
