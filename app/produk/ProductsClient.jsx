'use client';
import { useMemo, useState, useEffect } from 'react';
import { ProductCard } from '@/components/Cards';
export default function ProductsClient({ products, initialCat }) {
  const cats = ['Semua', ...new Set(products.map(p => p.category))];
  const [cat, setCat] = useState(cats.includes(initialCat) ? initialCat : 'Semua');
  const [q, setQ] = useState(''); const [sort, setSort] = useState('laris');
  useEffect(() => { setCat(cats.includes(initialCat) ? initialCat : 'Semua'); }, [initialCat]); // eslint-disable-line
  const list = useMemo(() => {
    const l = products.filter(p => (cat === 'Semua' || p.category === cat) && (p.title + ' ' + p.desc).toLowerCase().includes(q.toLowerCase()));
    return l.sort(sort === 'murah' ? (a, b) => a.price - b.price : sort === 'mahal' ? (a, b) => b.price - a.price : sort === 'baru' ? (a, b) => b.createdAt - a.createdAt : (a, b) => b.sold - a.sold);
  }, [products, cat, q, sort]);
  return (
    <>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 18 }}>
        <input className="search-in" style={{ flex: 1, minWidth: 220 }} placeholder="Cari aplikasi favoritmu..." value={q} onChange={e => setQ(e.target.value)} aria-label="Cari produk" />
        <select className="select" style={{ width: 'auto', borderRadius: 999, height: 56 }} value={sort} onChange={e => setSort(e.target.value)} aria-label="Urutkan"><option value="laris">Terlaris</option><option value="murah">Harga terendah</option><option value="mahal">Harga tertinggi</option><option value="baru">Terbaru</option></select>
      </div>
      <div className="tabs">{cats.map(c => <button key={c} className={'tab' + (c === cat ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}</div>
      <div className="grid-p3 all" style={{ margin: '24px 0 50px' }}>{list.length ? list.map(p => <ProductCard key={p.id} p={p} voucher={p.voucher} />) : <div className="empty" style={{ gridColumn: '1/-1' }}><p className="h3">Belum ketemu?</p><p>Coba kata kunci lain atau pilih kategori yang cocok.</p></div>}</div>
    </>
  );
}
