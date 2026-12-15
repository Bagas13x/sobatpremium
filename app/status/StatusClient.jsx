'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { IBell, IQR, IReceipt, ITrash } from '@/components/Icons';
import { api, toast, confirmBox, waLink } from '@/lib/client';
import { openPayment } from '@/lib/payment';
import { rp, fmtDT, STATUS, CANCEL } from '@/lib/format';

function Order({ o, u, active, rewardValue }) {
  const router = useRouter(); const ta = useRef(null); const paid = !!o.paidAt;
  const confirm = async () => {
    const popup = window.open('about:blank', '_blank');
    try {
      const r = await api(`/api/orders/${o.id}/confirm`, { method: 'POST', body: { note: ta.current.value } });
      ta.current.value = '';
      const url = waLink('2685121579597', r.text);
      if (popup) popup.location.href = url;
      else window.location.href = url;
      router.refresh();
    } catch (e) { popup?.close(); toast(e.message, 'err'); }
  };
  const remind = async e => { const b = e.currentTarget; try { await api(`/api/orders/${o.id}/remind`, { method: 'POST' }); b.animate([{ transform: 'rotate(-14deg)' }, { transform: 'none' }], { duration: 500 }); toast('Admin sudah kami ingatkan', 'ok'); } catch (er) { toast(er.message, 'err'); } };
  const cancel = async () => { if (!await confirmBox(o.status === 'belum_bayar' ? 'Batalkan pesanan yang belum dibayar ini?' : 'Mau ajukan pembatalan? Admin akan meninjau dan mengabari kamu. Dana dikembalikan kalau pengajuan disetujui.', o.status === 'belum_bayar' ? 'Batalkan' : 'Ajukan', o.status === 'belum_bayar')) return; try { const r = await api(`/api/orders/${o.id}/cancel`, { method: 'POST' }); toast(r.result === 'dibatalkan' ? 'Pesanan dibatalkan' : 'Pengajuan terkirim', 'ok'); router.refresh(); } catch (e) { toast(e.message, 'err'); } };
  return (
    <article className={'order reveal' + (active ? ' active' : '')}>
      <div className="oh"><span className="oid">{o.id}</span><span className="odate">{fmtDT(o.createdAt)}</span><span className={`sbadge ${paid ? 's-sudah_bayar' : `s-${o.status}`}`}>{paid ? 'Sudah Bayar' : STATUS[o.status]}</span>{o.preorder && <span className="chip yellow">Pre-Order</span>}</div>
      <div className="info">Akun: {u.username}<br />Email: {u.email}<br />HP: {u.phone || '-'}</div>
      <div className="items">{o.items.map(i => <span key={i.pid}>{i.title} × {i.qty} — {rp(i.price * i.qty)}</span>)}</div>
      <div className="tot">Total: {rp(o.total)}{paid && o.payment?.unique_code ? <small className="muted" style={{ fontWeight: 500, fontSize: 13 }}> (dibayar {rp(o.payment.amount)})</small> : null}</div>
      {!!o.paymentAdjustment && <div className="info" style={{ marginTop: 0 }}>Termasuk penyesuaian minimum QRIS: {rp(o.paymentAdjustment)}</div>}
      <div className="info" style={{ marginTop: 0 }}>Pembatalan: {CANCEL[o.cancel || 'belum']}</div>
      {o.adminNote && <div className="admin-note">Catatan admin: {o.adminNote}</div>}
      {o.comments.length > 0 && <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>{o.comments.map((c, i) => <div key={i} style={{ background: c.by === 'admin' ? 'var(--blue-l)' : '#fff', border: c.by === 'admin' ? 0 : '1px solid var(--line)', padding: '10px 14px', borderRadius: 14, fontSize: 14 }}><b>{c.by === 'admin' ? 'Admin' : 'Kamu'}</b> · <span className="muted">{fmtDT(c.at)}</span><br />{c.text}</div>)}</div>}
      <textarea ref={ta} className="textarea" style={{ marginTop: 14, minHeight: 110 }} placeholder="Tulis catatan untuk admin (opsional)" maxLength={500} />
      <div className="act"><button className="btn btn-wa" onClick={confirm}>Kirim Catatan</button><button className="round-ic blue" onClick={remind} aria-label="Ingatkan admin" title="Ingatkan admin"><IBell /></button></div>
      <div className="tools">
        {paid ? <Link className="round-ic line" href={`/struk/${o.id}`} aria-label="Lihat struk" title="Struk pembayaran"><IReceipt /></Link>
          : o.status === 'belum_bayar' ? <><button className="round-ic soft" onClick={() => openPayment(o.id, { rewardValue, onPaid: () => router.push('/struk/' + o.id), onChange: () => router.refresh() })} aria-label={o.payment?.status === 'pending' ? 'Buka QRIS' : 'Buat QRIS'} title={o.payment?.status === 'pending' ? 'Buka QRIS yang sedang aktif' : 'Buat QRIS'}><IQR /></button><span className="muted" style={{ fontSize: 14 }}>{o.payment?.status === 'pending' ? 'Buka QRIS' : 'Bayar dengan QRIS'}</span></> : null}
        {(o.status === 'belum_bayar' || (o.status === 'diproses' && o.cancel === 'belum')) && <button className="btn btn-danger btn-sm" style={{ marginLeft: 'auto' }} onClick={cancel}>{o.status === 'belum_bayar' ? 'Batalkan pesanan' : 'Ajukan pembatalan'}</button>}
      </div>
    </article>
  );
}
export default function StatusClient({ user, orders, stats, rewardValue }) {
  const router = useRouter();
  const activeId = orders.find(o => ['belum_bayar', 'diproses'].includes(o.status))?.id;
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') router.refresh(); };
    const timer = setInterval(refresh, 5000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, [router]);
  const clear = async () => {
    const n = orders.filter(o => ['dibatalkan', 'kedaluwarsa'].includes(o.status)).length;
    if (!n) return toast('Tidak ada riwayat dibatalkan/kedaluwarsa');
    if (!await confirmBox(`Sembunyikan ${n} pesanan dibatalkan/kedaluwarsa dari riwayat?`, 'Bersihkan')) return;
    await api('/api/orders/hide', { method: 'POST' }); router.refresh();
  };
  return (
    <div className="narrow" style={{ width: 'min(1040px,100% - 32px)' }}>
      <div className="page-bar"><div className="ttl"><img src="/pwa-512.png" alt="" /><div><h1>Pesananmu</h1><p>Cek status dan update pesananmu di sini.</p></div></div><Link href="/troli" className="btn btn-blue">Ke troli</Link></div>
      <div className="panel reveal"><div className="stats-shell"><div className="stats">
        <div><div className="k">Total pesanan</div><div className="v">{stats.total}</div></div>
        <div><div className="k">Proses</div><div className="v">{stats.proses}</div></div>
        <div><div className="k">Sudah Bayar</div><div className="v">{stats.lunas}</div></div>
        <div><div className="k">Belum Bayar</div><div className="v">{stats.belum}</div></div>
        <div><div className="k">Total belanja</div><div className="v">{rp(stats.spent)}</div></div>
        <button className="round-ic trash" style={{ background: 'var(--blue)', color: '#fff', width: 52, height: 52 }} onClick={clear} aria-label="Bersihkan riwayat" title="Bersihkan riwayat dibatalkan & kedaluwarsa"><ITrash /></button>
      </div></div></div>
      <div style={{ marginBottom: 40 }}>{orders.length ? orders.map(o => <Order key={o.id} o={o} u={user} active={o.id === activeId} rewardValue={rewardValue} />) : <div className="panel empty" style={{ marginTop: 18 }}><p className="h3">Belum ada pesanan</p><p>Pesananmu akan muncul di sini setelah checkout.</p><Link href="/produk" className="btn btn-blue" style={{ marginTop: 14 }}>Cari produk</Link></div>}</div>
    </div>
  );
}
