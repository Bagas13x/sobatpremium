import { update } from '@/lib/db';
import { ownOrder } from '@/lib/ownOrder';
import { createTx, kipayMode, payLink } from '@/lib/kipay';
import { ok, fail, handle } from '@/lib/api';
export const POST = handle(async (req, ctx) => {
  const { o, id } = await ownOrder(ctx);
  if (o.paidAt) return fail('Pesanan sudah lunas');
  if (o.status !== 'belum_bayar') return fail('Pesanan ini tidak bisa dibayar');
  const p = o.payment;
  if (p && p.status === 'pending' && new Date(p.expires_at) > new Date()) return ok({ payment: pub(p), mode: kipayMode() });
  let total = o.total;
  if (total < 1000) {
    total = await update(d => {
      const x = d.orders.find(q => q.id === id);
      const adjustment = Math.max(0, 1000 - x.total);
      x.paymentAdjustment = (x.paymentAdjustment || 0) + adjustment;
      x.total += adjustment;
      return x.total;
    });
  }
  let tx;
  try { tx = await createTx(total, 'SP-' + o.id.slice(0, 8)); }
  catch (e) { return ok({ error: 'QRIS otomatis gagal dibuat: ' + e.message, payLink: payLink(), total }, { status: 502 }); }
  await update(d => { const x = d.orders.find(q => q.id === id); x.payment = tx; });
  return ok({ payment: pub(tx), mode: kipayMode() });
});
const pub = p => { const { cancel_token, ...r } = p; return r; };
