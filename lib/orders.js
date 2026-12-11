import 'server-only';
import { rp, fmtDT, STATUS, dayKey, sid } from './format';

export function logAct(d, userId, text) { d.activity.unshift({ id: sid(), userId, text, at: Date.now() }); d.activity = d.activity.slice(0, 500); }

/** Validasi voucher terhadap item (harga dari database, bukan dari browser). */
export function checkVoucher(d, code, items, subtotal, userId) {
  const v = d.vouchers.find(x => x.code.toUpperCase() === String(code || '').trim().toUpperCase());
  if (!v) return { err: 'Kode voucher tidak ditemukan' };
  if (!v.active) return { err: 'Voucher sedang nonaktif' };
  if (v.ownerId && v.ownerId !== userId) return { err: 'Voucher ini milik akun lain' };
  if (v.expires && new Date(v.expires + 'T23:59:59+07:00') < new Date()) return { err: 'Voucher sudah kedaluwarsa' };
  if (v.quota && v.used >= v.quota) return { err: 'Kuota voucher habis' };
  const base = v.productId ? items.filter(i => i.pid === v.productId).reduce((a, i) => a + i.price * i.qty, 0) : subtotal;
  if (v.productId && !base) return { err: 'Voucher khusus ' + (d.products.find(p => p.id === v.productId)?.title || 'produk tertentu') };
  if (subtotal < (v.min || 0)) return { err: 'Minimal belanja ' + rp(v.min) };
  const disc = v.type === 'percent' ? Math.floor(base * v.value / 100) : Math.min(v.value, base);
  return { v, disc };
}
/** Hitung total dari daftar {pid, qty}. */
export function quote(d, lines, voucherCode, userId) {
  const items = [];
  for (const l of lines || []) {
    const p = d.products.find(x => x.id === l.pid); const qty = Math.max(1, Math.min(99, Math.round(+l.qty || 1)));
    if (p) items.push({ pid: p.id, title: p.title, category: p.category, duration: p.duration, price: p.price, qty, stock: p.stock });
  }
  const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0);
  const tax = items.length ? Number(d.settings.tax) || 0 : 0;
  const vc = voucherCode ? checkVoucher(d, voucherCode, items, subtotal, userId) : null;
  const discount = vc?.disc || 0;
  const beforeMinimum = Math.max(0, subtotal + tax - discount);
  const paymentAdjustment = items.length ? Math.max(0, 1000 - beforeMinimum) : 0;
  return { items, subtotal, tax, discount, paymentAdjustment, voucher: vc?.v?.code || '', voucherErr: vc?.err || '', total: beforeMinimum + paymentAdjustment };
}
export function report(d, o, head = 'LAPORAN TRANSAKSI') {
  const u = d.users.find(x => x.id === o.userId) || {};
  return [`[${head}] ${d.settings.storeName}`, `Invoice: #${o.id}`, `Status: ${STATUS[o.status]}${o.paidAt ? ' (LUNAS)' : ''}`, `Tanggal: ${fmtDT(o.paidAt || o.createdAt)}`,
    `Pembeli: ${u.username || '-'} | ${u.email || '-'} | ${u.phone || '-'}`, 'Item:', ...o.items.map(i => `- ${i.title} x${i.qty} = ${rp(i.price * i.qty)}`),
    `Subtotal: ${rp(o.subtotal)}`, `Pajak: ${rp(o.tax)}`, o.discount ? `Diskon (${o.voucher}): -${rp(o.discount)}` : null, o.paymentAdjustment ? `Penyesuaian minimum QRIS: ${rp(o.paymentAdjustment)}` : null, `Total: ${rp(o.total)}`,
    o.payment ? `Dibayar QRIS: ${rp(o.payment.amount)} (kode unik ${o.payment.unique_code})\nTRX: ${o.payment.trx_id}` : null].filter(Boolean).join('\n');
}
export function streakOf(u) {
  u.streak ||= { progress: 0, current: 0, best: 0, total: 0, days: [], rewards: [], last: '' };
  const y = dayKey(Date.now() - 864e5), t = dayKey();
  if (u.streak.last && u.streak.last !== t && u.streak.last !== y) u.streak.current = 0;
  return u.streak;
}
function addStreak(d, u) {
  const st = streakOf(u), t = dayKey(), y = dayKey(Date.now() - 864e5), target = d.settings.rewardTarget || 7;
  const before = st.progress;
  st.total++; st.progress++;
  if (st.last !== t) { st.current = st.last === y ? st.current + 1 : 1; st.last = t; if (!st.days.includes(t)) st.days.push(t); st.days = st.days.slice(-60); }
  st.best = Math.max(st.best, st.current);
  let reward = null;
  if (st.progress >= target) {
    st.progress = 0;
    reward = 'GRATIS-' + sid().slice(0, 5).toUpperCase();
    d.vouchers.push({ id: sid(), code: reward, type: 'fixed', value: d.settings.rewardValue || 20000, min: 0, quota: 1, used: 0, expires: new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10), active: true, productId: '', ownerId: u.id, showHome: false, createdAt: Date.now() });
    st.rewards.push({ code: reward, at: Date.now() });
    logAct(d, u.id, `Mendapat hadiah streak: voucher ${reward}`);
  }
  return { before, after: st.progress, current: st.current, total: st.total, reward, target };
}
/** Tandai lunas (idempoten): kurangi stok, catat voucher, naikkan streak. */
export function markPaid(d, o, tx) {
  if (o.paidAt) return null;
  o.paidAt = Date.now(); o.status = 'diproses';
  o.payment = { ...(o.payment || {}), ...tx, status: 'paid' }; delete o.payment.cancel_token;
  for (const i of o.items) { const p = d.products.find(x => x.id === i.pid); if (p) { p.stock = Math.max(0, p.stock - i.qty); p.sold = (p.sold || 0) + i.qty; } }
  if (o.voucher) { const v = d.vouchers.find(x => x.code === o.voucher); if (v) v.used = (v.used || 0) + 1; }
  const u = d.users.find(x => x.id === o.userId);
  o.streakGain = u ? addStreak(d, u) : null;
  logAct(d, o.userId, `Membayar pesanan #${o.id.slice(0, 8)} sebesar ${rp(o.payment.amount || o.total)}`);
  return o.streakGain;
}

export const strip = o => { const x = structuredClone(o); if (x.payment) delete x.payment.cancel_token; return x; };
