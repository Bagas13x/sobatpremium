import crypto from 'node:crypto';
import { db, update } from '@/lib/db';
import { getTx } from '@/lib/kipay';
import { markPaid, report } from '@/lib/orders';
import { notify } from '@/lib/notify';
import { ok, fail } from '@/lib/api';

// Webhook KiPay: verifikasi HMAC-SHA256 atas "{timestamp}.{deliveryId}.{rawBody}", jendela replay 5 menit,
// lalu baca ulang status transaksi dari API sebelum menandai lunas.
export async function POST(req) {
  const secret = process.env.KIPAY_WEBHOOK_SECRET; if (!secret) return fail('Webhook belum dikonfigurasi', 503);
  const raw = await req.text();
  const ts = req.headers.get('x-webhook-timestamp') || '', did = req.headers.get('x-webhook-delivery') || '';
  const sig = (req.headers.get('x-webhook-signature') || '').replace(/^sha256=/, '');
  if (!ts || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return fail('Timestamp kedaluwarsa', 401);
  const exp = crypto.createHmac('sha256', secret).update(`${ts}.${did}.${raw}`).digest('hex');
  if (sig.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return fail('Signature tidak valid', 401);
  let ev; try { ev = JSON.parse(raw); } catch { return fail('Payload tidak valid'); }
  const trx = ev?.transaction?.trx_id;
  const o = trx && (await db()).orders.find(x => x.payment?.trx_id === trx);
  if (!o) return ok({ ignored: true });
  if (ev.event === 'transaction.paid') {
    const t = await getTx(trx);
    if (t.status === 'paid') { const gain = await update(d => markPaid(d, d.orders.find(x => x.id === o.id), t)); if (gain !== null) notify(report((await db()), (await db()).orders.find(x => x.id === o.id), 'WEBHOOK LUNAS'), 'pembayaran'); }
  } else if (ev.event === 'transaction.cancelled' || ev.event === 'transaction.expired') {
    await update(d => { const x = d.orders.find(q => q.id === o.id); if (x.payment) x.payment.status = ev.event.split('.')[1]; });
  }
  return ok({ ok: true });
}
