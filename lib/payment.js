'use client';
// Alur bayar QRIS: buat/ambil transaksi, tampilkan QR, cek status berkala, efek streak saat lunas.
import { api, modal, toast, confirmBox, qrSVG, esc } from './client';
import { rp } from './format';

function flameHTML(level = 1, off = false) {
  const hot = level >= 5, mid = level >= 3, o = off ? '#C9C6BD' : hot ? '#E8452C' : mid ? '#F26A2E' : '#F7913A', i = off ? '#E4E1D8' : hot ? '#FFB23F' : '#FFC94A';
  return `<svg class="flame ${off ? 'off' : ''}" viewBox="0 0 120 140"><path d="M60 4C66 30 98 44 98 88a38 38 0 0 1-76 0c0-20 10-30 18-40 2 12 8 18 14 20C52 48 50 26 60 4z" fill="${o}"/><g class="f2"><path d="M60 54c4 16 22 22 22 44a22 22 0 0 1-44 0c0-10 5-16 10-22 2 7 5 10 9 11-2-12-1-22 3-33z" fill="${i}"/></g><ellipse cx="60" cy="118" rx="12" ry="7" fill="#FFF3C4" opacity=".85"/></svg>`;
}
export function streakFX(g, rewardValue = 20000) {
  return new Promise(res => {
    if (!g) return res();
    const shown = g.reward ? g.target : g.after;
    const w = document.createElement('div'); w.className = 'streak-fx';
    w.innerHTML = `<div class="box"><div class="flame-wrap">${flameHTML(shown)}${[0, 1, 2, 3, 4].map(i => `<span class="ember" style="left:${30 + i * 12}%;--dx:${(i - 2) * 14}px;animation-delay:${i * .45}s"></span>`).join('')}<span class="num">${g.before}</span></div>
      <h2>${g.reward ? 'Streak penuh!' : 'Streak menyala'}</h2><p style="opacity:.9;margin-top:6px">${g.reward ? `Voucher <b>${esc(g.reward)}</b> senilai ${rp(rewardValue)} masuk ke akunmu.` : `${shown} dari ${g.target} pesanan lunas · ${g.current} hari beruntun`}</p>
      <button class="btn btn-blue" style="margin-top:18px">Lanjut ke struk</button></div>`;
    document.body.append(w);
    const num = w.querySelector('.num'), wrap = w.querySelector('.flame-wrap');
    wrap.animate([{ transform: 'translateY(60px) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.22,1,.36,1)' });
    let v = g.before; const step = () => { if (v < shown) { v++; num.textContent = v; num.animate([{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], { duration: 400 }); } };
    setTimeout(step, 700); setTimeout(() => { if (v < shown) { v = shown; num.textContent = v; } }, 1400);
    let done = false; const close = () => { if (done) return; done = true; w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250 }).onfinish = () => { w.remove(); res(); }; };
    w.querySelector('button').onclick = close; setTimeout(close, 4200);
  });
}
export async function openPayment(orderId, { onPaid, onChange, rewardValue } = {}) {
  let poll, stopped = false;
  const m = modal({ title: 'Bayar dengan QRIS', html: '<div class="empty"><div class="pulse-dot" style="margin:0 auto"></div><p style="margin-top:14px">Menyiapkan QRIS...</p></div>', onClose: () => { stopped = true; clearInterval(poll); } });
  let pay;
  try { ({ payment: pay } = await api(`/api/orders/${orderId}/pay`, { method: 'POST' })); }
  catch (e) {
    onChange?.();
    const link = e.data?.payLink;
    m.body.innerHTML = `<div class="empty" style="padding:24px 6px"><p class="h3">QRIS otomatis belum bisa dibuat</p><p style="margin-top:6px">${esc(e.message)}</p>
      ${link ? `<div class="notice" style="margin-top:16px;text-align:left">Bayar lewat halaman KiPay sebesar <b>${rp(e.data.total)}</b>, lalu tekan <b>Konfirmasi Pemesanan &amp; Kirim Admin</b> di halaman Status Pemesanan dan sertakan bukti bayar. Admin akan memverifikasi manual.</div>
      <a class="btn btn-blue btn-block" style="margin-top:14px" href="${esc(link)}" target="_blank" rel="noopener">Buka halaman bayar KiPay</a>` : ''}
      <button class="btn btn-soft btn-block" style="margin-top:10px" data-retry>Coba buat QR lagi</button></div>`;
    m.body.querySelector('[data-retry]').onclick = () => { m.close(); setTimeout(() => openPayment(orderId, { onPaid, onChange, rewardValue }), 250); };
    return;
  }
  const exp = new Date(pay.expires_at);
  m.body.innerHTML = `<div class="qr-box">${qrSVG(pay.qr_payload)}</div>
    <p class="muted" style="text-align:center;margin-top:14px">Total yang harus dibayar</p><p class="pay-amt">${rp(pay.amount)}</p>
    <p class="muted" style="text-align:center;font-size:13px">Sudah termasuk kode unik ${esc(pay.unique_code)}. Bayar persis sesuai nominal.</p>
    <div class="panel" style="margin-top:16px;padding:16px 18px"><div class="kv"><span>No. Transaksi</span><b>${esc(pay.trx_id)}</b></div><div class="kv"><span>Pesanan</span><b>#${esc(orderId.slice(0, 8))}</b></div><div class="kv"><span>Berlaku sampai</span><b data-count>--:--</b></div><div class="kv"><span>Status</span><b style="display:flex;gap:8px;align-items:center"><span class="pulse-dot"></span><span data-st>Menunggu pembayaran</span></b></div></div>
    <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap"><button class="btn btn-blue" style="flex:1" data-check>Cek status</button><button class="btn btn-danger" data-cancel>Batalkan</button></div>`;
  const tick = () => { const s = Math.max(0, Math.round((exp - new Date()) / 1000)); const c = m.body.querySelector('[data-count]'); if (c) c.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const check = async manual => {
    if (stopped) return; tick();
    try {
      const r = await api(`/api/orders/${orderId}/check`);
      if (r.status === 'paid') { clearInterval(poll); stopped = true; m.close(); toast('Pembayaran berhasil, struk siap', 'ok'); await streakFX(r.streak, rewardValue); onPaid?.(); return; }
      if (['expired', 'cancelled'].includes(r.status) || exp < new Date()) {
        clearInterval(poll); onChange?.();
        m.body.innerHTML = `<div class="empty"><p class="h3">QRIS ${r.status === 'cancelled' ? 'dibatalkan' : 'kedaluwarsa'}</p><p>${r.status === 'cancelled' ? 'Pesanan ini sudah dibatalkan.' : 'Buat QR baru untuk melanjutkan pembayaran.'}</p>${r.status === 'cancelled' ? '' : '<button class="btn btn-blue" style="margin-top:14px" data-renew>Buat QR baru</button>'}</div>`;
        const b = m.body.querySelector('[data-renew]'); if (b) b.onclick = () => { m.close(); setTimeout(() => openPayment(orderId, { onPaid, onChange, rewardValue }), 250); };
        return;
      }
      if (manual) toast('Pembayaran belum masuk');
    } catch (e) { if (manual) toast(e.message, 'err'); }
  };
  tick(); poll = setInterval(() => check(false), 4000);
  m.body.querySelector('[data-check]').onclick = () => check(true);
  m.body.querySelector('[data-cancel]').onclick = async () => {
    if (!await confirmBox('Batalkan QRIS dan pesanan ini?')) return;
    try { await api(`/api/orders/${orderId}/cancel`, { method: 'POST' }); toast('Pesanan dibatalkan'); } catch (e) { toast(e.message, 'err'); }
    stopped = true; clearInterval(poll); m.close(); onChange?.();
  };
}
