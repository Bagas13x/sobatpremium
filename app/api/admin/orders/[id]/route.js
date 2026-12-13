import crypto from 'node:crypto';
import { db, update } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { getTx } from '@/lib/kipay';
import { markPaid, report, logAct } from '@/lib/orders';
import { notify } from '@/lib/notify';
import { ok, fail, handle, body, str } from '@/lib/api';
import { STATUS, rp, sid } from '@/lib/format';
import { returnAutoStock } from '@/lib/auto-stock';
export const DELETE = handle(async (req, ctx) => {
  await requireAdmin();
  const { id } = await ctx.params, { password } = await body(req);
  const expected = Buffer.from(process.env.ORDER_DELETE_PASSWORD || 'sobatpremium26');
  const provided = Buffer.from(String(password || ''));
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) return fail('Password konfirmasi salah', 403);
  const deleted = await update(d => {
    const index = d.orders.findIndex(o => o.id === id);
    if (index < 0) return false;
    d.orders.splice(index, 1);
    return true;
  });
  return deleted ? ok({}) : fail('Order tidak ditemukan', 404);
});
export const PUT = handle(async (req, ctx) => {
  const a = await requireAdmin(); const { id } = await ctx.params; const b = await body(req);
  const o = (await db({ fresh: true })).orders.find(x => x.id === id); if (!o) return fail('Order tidak ditemukan', 404);
  if (b.action === 'check') {
    if (!o.payment) return fail('Belum ada transaksi');
    const t = await getTx(o.payment.trx_id);
    if (t.status === 'paid') { const g = await update(d => markPaid(d, d.orders.find(x => x.id === id), t)); if (g !== null) { const latest = await db({ fresh: true }); notify(report(latest, latest.orders.find(x => x.id === id)), 'pembayaran'); } }
    return ok({ status: t.status });
  }
  if (b.action === 'markPaid') {
    if (o.paidAt) return fail('Sudah lunas');
    await update(d => markPaid(d, d.orders.find(x => x.id === id), { trx_id: 'MANUAL-' + sid().toUpperCase(), amount: o.total, unique_code: 0, status: 'paid', provider: 'manual', mode: 'manual' }));
    const latest = await db({ fresh: true }); notify(report(latest, latest.orders.find(x => x.id === id), 'LUNAS MANUAL'), 'pembayaran'); return ok({});
  }
  if (b.action === 'approveCancel' || b.action === 'rejectCancel') {
    await update(d => { const x = d.orders.find(q => q.id === id);
      if (b.action === 'approveCancel') { x.cancel = 'disetujui'; x.status = 'dibatalkan'; if (x.paidAt) x.items.forEach(i => { const p = d.products.find(q => q.id === i.pid), autoQty = Math.max(0, Number(x.autoFulfilled?.[i.pid]) || 0); if (p) p.stock += Math.max(0, i.qty - autoQty); }); else returnAutoStock(d, x); }
      else x.cancel = 'ditolak';
      logAct(d, x.userId, `Pembatalan #${id.slice(0, 8)} ${x.cancel}`); });
    if (b.action === 'approveCancel') notify(`[BATAL DISETUJUI] Pesanan #${id}\nRefund: ${rp(o.total)}`, 'pembatalan');
    return ok({});
  }
  if (b.status === 'sudah_bayar' && !o.paidAt) return fail('Gunakan aksi pembayaran agar stok otomatis terkirim dan tercatat.');
  await update(d => {
    const x = d.orders.find(q => q.id === id);
    if (b.status && STATUS[b.status] && b.status !== x.status) { if (!x.paidAt && ['dibatalkan', 'kedaluwarsa'].includes(b.status)) returnAutoStock(d, x); x.status = b.status; logAct(d, x.userId, `Status #${id.slice(0, 8)} → ${STATUS[b.status]}`); }
    if (b.adminNote !== undefined) x.adminNote = str(b.adminNote, 10000);
    const cm = str(b.comment, 500); if (cm) x.comments.push({ by: 'admin', text: cm, at: Date.now() });
    logAct(d, a.id, `Admin memperbarui order #${id.slice(0, 8)}`);
  });
  return ok({});
});
