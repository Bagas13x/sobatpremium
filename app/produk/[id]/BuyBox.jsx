'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ICart } from '@/components/Icons';
import { cart, toast } from '@/lib/client';
export default function BuyBox({ id, stock }) {
  const [q, setQ] = useState(1); const router = useRouter(); const off = stock <= 0;
  const add = () => { cart.add(id, q, stock); toast('Ditambahkan ke troli', 'ok'); };
  const buy = () => { const c = cart.get().map(x => ({ ...x, checked: false })); const it = c.find(x => x.pid === id); if (it) { it.qty = q; it.checked = true; } else c.push({ pid: id, qty: q, checked: true }); cart.set(c); router.push('/troli'); };
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}><b style={{ fontSize: 20 }}>Jumlah</b>
        <div className="stepper fill"><button onClick={() => setQ(x => Math.max(1, x - 1))} aria-label="Kurangi">–</button><span>{q}</span><button onClick={() => setQ(x => Math.min(Math.max(1, stock), x + 1))} aria-label="Tambah">+</button></div></div>
      <div className="pd-buy"><button className="btn btn-blue" disabled={off} onClick={buy}>Lanjut ke pembayaran</button><button className="cart-circle" disabled={off} onClick={add} aria-label="Tambah ke troli"><ICart /></button></div>
    </>
  );
}
