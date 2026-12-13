'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Media from '@/components/Media';
import { IX } from '@/components/Icons';
import { api, cart, toast, useMe, confirmBox } from '@/lib/client';
import { openPayment } from '@/lib/payment';
import { rp } from '@/lib/format';

export default function CartClient({ rewardValue }) {
  const router = useRouter(); const [me, ready] = useMe();
  const [items, setItems] = useState(null), [prods, setProds] = useState({});
  const [q, setQ] = useState(''), [tab, setTab] = useState('Semua'), [agree, setAgree] = useState(false);
  const [vcode, setVcode] = useState(''), [applied, setApplied] = useState(''), [quote, setQuote] = useState(null), [busy, setBusy] = useState(false);
  // muat troli + data produk terbaru dari server
  useEffect(() => {
    const load = async () => {
      const c = cart.get(); setItems(c);
      if (!c.length) return;
      try { const { products } = await api('/api/products?ids=' + c.map(x => x.pid).join(',')); const m = {}; products.forEach(p => m[p.id] = p); setProds(m); const clean = c.filter(x => m[x.pid]); if (clean.length !== c.length) cart.set(clean); setItems(clean); } catch (e) { toast(e.message, 'err'); }
    };
    load(); window.addEventListener('sp:cart', () => setItems(cart.get())); 
  }, []);
  const sel = useMemo(() => (items || []).filter(x => x.checked && prods[x.pid]), [items, prods]);
  useEffect(() => {
    if (!sel.length) return setQuote(null);
    const t = setTimeout(() => api('/api/quote', { method: 'POST', body: { lines: sel, voucher: applied } }).then(setQuote).catch(() => {}), 150);
    return () => clearTimeout(t);
  }, [sel, applied]);
  const save = c => { cart.set(c); setItems(c); };
  if (items === null) return <div className="narrow"><div className="skeleton" style={{ height: 300, marginTop: 30 }} /></div>;
  const all = items.filter(x => prods[x.pid] || !Object.keys(prods).length);
  const cats = ['Semua', ...new Set(all.map(x => prods[x.pid]?.category).filter(Boolean))];
  const shown = all.filter(x => { const p = prods[x.pid]; return p && (tab === 'Semua' || p.category === tab) && p.title.toLowerCase().includes(q.toLowerCase()); });
  const buy = async () => {
    if (!me) { toast('Masuk dulu ya'); return router.push('/login?next=/troli'); }
    if (!me.phone) { toast('Lengkapi nomor WhatsApp di profil dulu', 'err'); return router.push('/profil'); }
    for (const i of sel) { const p = prods[i.pid]; if (p.autoStock && p.stock < i.qty) return toast(`Stok ${p.title} tidak cukup. Stok otomatis tidak menerima pre-order.`, 'err'); if (p.stock < i.qty && !await confirmBox(`Stok ${p.title} tinggal ${p.stock}. Lanjutkan sebagai Pre-Order?`, 'Lanjut Pre-Order', false)) return; }
    setBusy(true);
    try {
      const { order } = await api('/api/orders', { method: 'POST', body: { lines: sel.map(({ pid, qty }) => ({ pid, qty })), voucher: applied, agree } });
      save(cart.get().filter(x => !x.checked)); setApplied('');
      router.push('/status');
      setTimeout(() => openPayment(order.id, { rewardValue, onPaid: () => router.push('/struk/' + order.id), onChange: () => router.refresh() }), 400);
    } catch (e) { toast(e.message, 'err'); setBusy(false); }
  };
  return (
    <div className="narrow">
      <div className="page-bar"><div className="ttl"><img src="/media/logo.webp" alt="" /><h1>Troli</h1></div><Link href="/produk" className="btn btn-blue">Lanjut belanja</Link></div>
      <div className="panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '22px 22px 0' }}><input className="search-in" placeholder="Cari produk di troli..." value={q} onChange={e => setQ(e.target.value)} aria-label="Cari di troli" /></div>
        <div className="tabs" style={{ padding: '18px 22px' }}>{cats.map(t => <button key={t} className={'tab' + (t === tab ? ' on' : '')} onClick={() => setTab(t)}>{t}</button>)}</div>
        <div style={{ padding: '0 22px 6px' }}>{shown.length ? shown.map(x => { const p = prods[x.pid]; return (
          <div className="cart-item" key={x.pid}>
            <input type="checkbox" checked={x.checked} onChange={e => save(cart.get().map(c => c.pid === x.pid ? { ...c, checked: e.target.checked } : c))} aria-label={`Pilih ${p.title}`} />
            <Link className="th" href={`/produk/${p.id}`}><Media m={p.media} title={p.title} /></Link>
            <div><div className="nm">{p.title}</div><div className="ct">{p.category}</div><div className={'st' + (p.stock < x.qty ? ' stock-low' : '')}><b>Stok:</b> <b>{p.stock}</b></div></div>
            <button className="x" onClick={() => save(cart.get().filter(c => c.pid !== x.pid))} aria-label="Hapus"><IX /></button>
            <div className="bottom"><div className="stepper"><button onClick={() => save(cart.get().map(c => c.pid === x.pid ? { ...c, qty: Math.max(1, c.qty - 1) } : c))} aria-label="Kurangi">-</button><span>{x.qty}</span><button onClick={() => save(cart.get().map(c => c.pid === x.pid ? { ...c, qty: Math.min(Math.max(1, p.stock), c.qty + 1) } : c))} aria-label="Tambah">+</button></div><span className="line-price">{rp(p.price * x.qty)}</span></div>
          </div>); }) : <div className="empty"><img src="/media/logo.webp" alt="" style={{ width: 90, margin: '0 auto', borderRadius: 24, background: 'var(--teal)' }} /><p className="h3">{all.length ? 'Belum ada yang cocok' : 'Troli kamu masih kosong'}</p><p>Yuk cari aplikasi yang pas buat kebutuhanmu.</p><Link href="/produk" className="btn btn-blue" style={{ marginTop: 14 }}>Jelajahi produk</Link></div>}</div>
      </div>
      {all.length > 0 ? <div className="panel" id="summary">
        <h2 style={{ fontSize: 'clamp(22px,3vw,32px)', fontWeight: 800, marginBottom: 12 }}>Ringkasan belanja</h2>
        <div className="sum-row"><span>Subtotal</span><b>{rp(quote?.subtotal)}</b></div>
        <div className="sum-row"><span>Pajak</span><b>{rp(quote?.tax)}</b></div>
        {quote?.discount > 0 && <div className="sum-row"><span>Diskon ({quote.voucher})</span><b style={{ color: 'var(--green)' }}>-{rp(quote.discount)}</b></div>}
        {quote?.paymentAdjustment > 0 && <div className="sum-row"><span>Penyesuaian minimum QRIS</span><b>{rp(quote.paymentAdjustment)}</b></div>}
        <p style={{ fontWeight: 700, margin: '14px 0 4px', fontSize: 17 }}>Punya kode voucher?</p>
        <div className="voucher-row"><input className="input" placeholder="Masukkan kode" value={vcode} onChange={e => setVcode(e.target.value.toUpperCase())} aria-label="Kode voucher" />
          {applied && !quote?.voucherErr ? <button className="btn btn-danger" onClick={() => { setApplied(''); setVcode(''); }}>Hapus</button> : <button className="btn btn-blue" onClick={() => { if (!vcode.trim()) return toast('Masukkan kode voucher'); setApplied(vcode.trim()); }}>Pakai</button>}</div>
        {quote?.voucherErr && <p className="warn-red" style={{ marginTop: 8 }}>{quote.voucherErr}</p>}
        {applied && quote?.discount > 0 && <p style={{ marginTop: 8, color: 'var(--green)', fontWeight: 600, fontSize: 14 }}>Voucher dipakai, hemat {rp(quote.discount)}</p>}
        <div className="total-row"><span>Total</span><span>{rp(quote?.total)}</span></div>
        <label className="check" style={{ margin: '6px 0 18px' }}><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /> Saya paham stok bisa berubah. Jika produk habis, pesanan diproses sebagai pre-order atau dana dikembalikan.</label>
        <button className="btn btn-blue btn-xl btn-block" disabled={!agree || !sel.length || busy || !!quote?.voucherErr || !ready} onClick={buy}>{busy ? 'Menyiapkan pesanan...' : 'Lanjut ke pembayaran'}</button>
        {!sel.length && <p className="muted" style={{ fontSize: 13, marginTop: 8, textAlign: 'center' }}>Pilih minimal satu produk untuk lanjut.</p>}
        <Link href="/status" className="btn btn-ghost btn-xl btn-block" style={{ marginTop: 14 }}>Cek pesanan</Link>
      </div> : <Link href="/status" className="btn btn-ghost btn-xl btn-block" style={{ marginTop: 14 }}>Cek pesanan</Link>}
      <div style={{ height: 40 }} />
    </div>
  );
}
