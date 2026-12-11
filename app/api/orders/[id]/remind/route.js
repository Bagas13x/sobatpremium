import { ownOrder } from '@/lib/ownOrder';
import { notify } from '@/lib/notify';
import { ok, fail, handle } from '@/lib/api';
import { STATUS } from '@/lib/format';
const last = globalThis.__spBell ||= new Map();
export const POST = handle(async (req, ctx) => {
  const { o, u, id } = await ownOrder(ctx);
  if (Date.now() - (last.get(id) || 0) < 60000) return fail('Tunggu sebentar sebelum mengingatkan lagi', 429);
  last.set(id, Date.now());
  await notify(`[PENGINGAT] Pembeli menunggu pesanan #${id}\nStatus: ${STATUS[o.status]}\nAkun: ${u.username} (${u.phone || '-'})`, 'pengingat');
  return ok({});
});
