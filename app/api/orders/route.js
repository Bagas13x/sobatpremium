import { db, update } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { quote, logAct, report, strip } from '@/lib/orders';
import { notify } from '@/lib/notify';
import { ok, fail, handle, body } from '@/lib/api';
import crypto from 'node:crypto';
export const dynamic = 'force-dynamic';

export const GET = handle(async () => {
  const u = await requireUser();
  return ok({ orders: (await db()).orders.filter(o => o.userId === u.id && !o.hidden).map(strip) });
});

export const POST = handle(async req => {
  const u = await requireUser(); const b = await body(req);
  if (!b.agree) return fail('Centang persetujuan Pre-Order / pengembalian dana dulu');
  if (!u.phone) return fail('Lengkapi nomor WhatsApp di profil dulu');
  const o = await update(d => {
    const q = quote(d, b.lines, b.voucher, u.id);
    if (!q.items.length) throw new Error('Troli kosong');
    if (q.voucherErr) throw new Error(q.voucherErr);
    const o = { id: crypto.randomUUID(), userId: u.id, items: q.items.map(({ stock, ...i }) => i), subtotal: q.subtotal, tax: q.tax, discount: q.discount, paymentAdjustment: q.paymentAdjustment, voucher: q.voucher, total: q.total,
      status: 'belum_bayar', cancel: 'belum', adminNote: '', comments: [], createdAt: Date.now(), paidAt: null, payment: null, preorder: q.items.some(i => i.stock < i.qty) };
    d.orders.unshift(o); logAct(d, u.id, `Membuat pesanan #${o.id.slice(0, 8)}`);
    return o;
  });
  notify(report((await db()), o, 'PESANAN BARU'), 'pesanan');
  return ok({ order: strip(o) });
});
