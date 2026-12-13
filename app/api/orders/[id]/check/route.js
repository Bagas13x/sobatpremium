import { db, update } from '@/lib/db';
import { ownOrder } from '@/lib/ownOrder';
import { getTx } from '@/lib/kipay';
import { markPaid, report } from '@/lib/orders';
import { returnAutoStock } from '@/lib/auto-stock';
import { notify } from '@/lib/notify';
import { ok, handle } from '@/lib/api';
export const dynamic = 'force-dynamic';
export const GET = handle(async (req, ctx) => {
  const { o, id } = await ownOrder(ctx);
  if (o.paidAt) return ok({ status: 'paid', streak: o.streakGain || null });
  if (!o.payment) return ok({ status: 'none' });
  const t = await getTx(o.payment.trx_id);
  if (t.status === 'paid') {
    const gain = await update(d => markPaid(d, d.orders.find(x => x.id === id), t));
    if (gain !== null) notify(report((await db()), (await db()).orders.find(x => x.id === id)), 'pembayaran');
    return ok({ status: 'paid', streak: (await db()).orders.find(x => x.id === id).streakGain });
  }
  if (t.status !== o.payment.status) await update(d => { const x = d.orders.find(q => q.id === id); x.payment.status = t.status; if (['cancelled', 'expired'].includes(t.status) && x.status === 'belum_bayar') { returnAutoStock(d, x); x.status = t.status === 'expired' ? 'kedaluwarsa' : 'dibatalkan'; } });
  return ok({ status: t.status, expires_at: t.expires_at });
});
