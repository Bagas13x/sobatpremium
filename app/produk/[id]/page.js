import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { pubT } from '@/lib/view';
import { rp } from '@/lib/format';
import Media from '@/components/Media';
import Split from '@/components/Split';
import TestiCard from '@/components/TestiCard';
import { ProductCard } from '@/components/Cards';
import BuyBox from './BuyBox';
import { availableStock } from '@/lib/auto-stock';
export async function generateMetadata({ params }) { const { id } = await params; const x = (await db()).products.find(i => i.id === id); return { title: x?.title || 'Sobat Premium' }; }
export default async function Page({ params }) {
  const { id } = await params; const d = (await db()); const p = d.products.find(x => x.id === id); if (!p) notFound();
  const stock = availableStock(d, p);
  const u = await currentUser();
  const v = d.vouchers.find(x => x.id === p.voucherId && x.active && !x.ownerId);
  const testi = d.testimonials.filter(t => t.productId === p.id && t.status === 'tampil');
  const rel = d.products.filter(x => x.category === p.category && x.id !== p.id).slice(0, 3);
  return (
    <div className="wrap" style={{ paddingTop: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, margin: '10px 0 22px' }}><Link href="/produk" className="btn btn-ghost">Balik ke katalog</Link><Link href="/troli" className="btn btn-blue">Buka troli</Link></div>
      <div className="pd-grid">
        <div className="pd-media" data-hover><Media m={p.media} title={p.title} /></div>
        <div>
          <h1 className="pd-title">{p.title}</h1>
          <p style={{ color: '#4a5068', fontSize: 17 }}>{p.desc}</p>
          <ul className="feat">{String(p.features || '').split('\n').filter(Boolean).map((f, i) => <li key={i}>{f}</li>)}</ul>
          {v && <p className="chip pink" style={{ height: 34, marginBottom: 10 }}>Pakai kode {v.code} · {v.type === 'percent' ? `hemat ${v.value}%` : `hemat ${rp(v.value)}`}</p>}
          <div className="pd-price">{rp(p.price)}</div>
          <p style={{ color: 'var(--blue)', marginTop: 10, fontSize: 17 }}>{stock > 0 ? <><b>Stok tersedia:</b> <b>{stock}</b></> : <b className="stock-low">Stok habis</b>}</p>
          <p style={{ marginTop: 10, fontSize: 16 }}><b>Durasi:</b> {p.duration}</p>
          <BuyBox id={p.id} stock={stock} />
        </div>
      </div>
      {testi.length > 0 && <section className="section" style={{ paddingBottom: 0 }}><Split className="h2" text="Testimoni produk ini" style={{ marginBottom: 24 }} /><div className="grid-testi">{testi.map(t => <TestiCard key={t.id} t={pubT(d, t)} me={u?.id} />)}</div></section>}
      {rel.length > 0 && <section className="section"><Split className="h2" text="Produk serupa" style={{ marginBottom: 24 }} /><div className="grid-p3">{rel.map(x => <ProductCard key={x.id} p={{ ...x, stock: availableStock(d, x) }} />)}</div></section>}
      <div style={{ textAlign: 'center', padding: '40px 0' }}><img src="/media/logo.webp" alt="Sobat Premium" style={{ width: 'min(320px,60%)', margin: '0 auto' }} /><Link href="/privasi" style={{ textDecoration: 'underline', color: 'var(--muted)', display: 'inline-block', marginTop: 24 }}>Kebijakan Privasi &amp; Sertifikasi Layanan</Link></div>
    </div>
  );
}
