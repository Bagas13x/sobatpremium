import { update } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, handle } from '@/lib/api';
export const POST = handle(async () => {
  const u = await requireUser();
  const n = await update(d => { let n = 0; d.orders.forEach(o => { if (o.userId === u.id && ['dibatalkan', 'kedaluwarsa'].includes(o.status) && !o.hidden) { o.hidden = true; n++; } }); return n; });
  return ok({ hidden: n });
});
