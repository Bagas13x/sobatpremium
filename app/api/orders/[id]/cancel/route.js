import { db, update } from '@/lib/db';
import { ownOrder } from '@/lib/ownOrder';
import { cancelTx } from '@/lib/kipay';
import { logAct } from '@/lib/orders';
import { returnAutoStock } from '@/lib/auto-stock';
import { notify } from '@/lib/notify';
import { ok, fail, handle } from '@/lib/api';
import { rp } from '@/lib/format';
export const POST = handle(async (req, ctx) => {
  const { o, u, id } = await ownOrder(ctx);
  if (o.status === 'belum_bayar') {
    if (o.payment?.status === 'pending') {
      try { await cancelTx(o.payment.trx_id, o.payment.cancel_token); }
      catch { if (o.autoDelivery) return fail('Pembayaran belum berhasil dibatalkan. Stok otomatis tetap direservasi; coba lagi sebentar.'); }
    }
    await update(d => { const x = d.orders.find(q => q.id === id); returnAutoStock(d, x); x.status = 'dibatalkan'; x.cancel = 'disetujui'; if (x.payment) x.payment.status = 'cancelled'; logAct(d, u.id, `Membatalkan pesanan #${id.slice(0, 8)}`); });
    return ok({ result: 'dibatalkan' });
  }
  if (o.status === 'diproses' && o.cancel === 'belum') {
    await update(d => { d.orders.find(q => q.id === id).cancel = 'diajukan'; logAct(d, u.id, `Mengajukan pembatalan #${id.slice(0, 8)}`); });
    notify(`[PENGAJUAN BATAL] Pesanan #${id}\nAkun: ${u.username} (${u.phone || '-'})\nTotal: ${rp(o.total)}`, 'pembatalan');
    return ok({ result: 'diajukan' });
  }
  return fail('Pesanan ini tidak bisa dibatalkan');
});
