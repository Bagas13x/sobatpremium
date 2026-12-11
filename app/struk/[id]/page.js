import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { rp, fmtLong } from '@/lib/format';
import qrcode from 'qrcode-generator';
import PrintBtn from './PrintBtn';
export const metadata = { title: 'Struk Pembayaran' };
export default async function Page({ params }) {
  const { id } = await params; const u = await currentUser(); if (!u) redirect('/login?next=/struk/' + id);
  const d = (await db()); const o = d.orders.find(x => x.id === id);
  if (!o || (o.userId !== u.id && u.role !== 'admin')) notFound();
  if (!o.paidAt) redirect('/status');
  const s = d.settings, buyer = d.users.find(x => x.id === o.userId);
  const q = qrcode(0, 'M'); q.addData(`${s.storeName}|INV:${o.id}|TRX:${o.payment?.trx_id || '-'}|TOTAL:${o.total}|PAID:${new Date(o.paidAt).toISOString()}`); q.make();
  return (
    <div className="wrap" style={{ padding: '20px 0 60px' }}>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 20, flexWrap: 'wrap' }}><Link href="/status" className="btn btn-soft">Kembali ke pesanan</Link><PrintBtn /></div>
      <div className="receipt" style={{ position: 'relative' }}>
        <div className="lg"><img src="/media/logo.webp" alt="" /></div>
        <h2>{s.storeName}</h2><p className="s">Struk Pembayaran</p><div className="stamp-lunas">LUNAS</div>
        <hr /><div className="meta">
          <p><b>No. Invoice:</b> #{o.id}</p><p><b>Tanggal:</b> {fmtLong(o.paidAt)}</p><p><b>Status:</b> Pembayaran Berhasil</p>
          <p><b>Pembeli:</b> {buyer?.username || '-'}</p>{o.payment && <p><b>Metode:</b> QRIS · {o.payment.trx_id}</p>}
        </div><hr />
        <table><thead><tr><th>ITEM</th><th>QTY</th><th className="r">HARGA SATUAN</th><th className="r">JUMLAH</th></tr></thead>
          <tbody>{o.items.map(i => <tr key={i.pid}><td>{i.title}</td><td>{i.qty}</td><td className="r">{rp(i.price)}</td><td className="r">{rp(i.price * i.qty)}</td></tr>)}</tbody></table>
        <p className="sub">SUBTOTAL: {rp(o.subtotal)}</p><p className="sub">PAJAK: {rp(o.tax)}</p>{o.discount > 0 && <p className="sub">DISKON ({o.voucher}): -{rp(o.discount)}</p>}{o.paymentAdjustment > 0 && <p className="sub">PENYESUAIAN MINIMUM QRIS: {rp(o.paymentAdjustment)}</p>}
        <p className="tot">TOTAL: {rp(o.total)}</p>
        {o.payment?.unique_code ? <p className="sub">Dibayar via QRIS: {rp(o.payment.amount)} (termasuk kode unik {rp(o.payment.unique_code)})</p> : null}<hr />
        <div className="sig"><div className="qr" title="Kode verifikasi" dangerouslySetInnerHTML={{ __html: q.createSvgTag({ cellSize: 3, margin: 2, scalable: true }) }} /><div className="f"><b>{s.founder}</b><img src="/media/signature.png" alt="Tanda tangan founder" style={{ width: 200, height: 76, objectFit: 'contain', display: 'block', margin: '4px auto' }} /><div style={{ fontSize: 14 }}>{s.founderName}</div></div></div>
        <p className="thanks">Terima Kasih sudah berbelanja di {s.storeName}</p>
      </div>
    </div>
  );
}
