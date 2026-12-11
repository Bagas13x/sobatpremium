import { db, update } from '@/lib/db';
import { ownOrder } from '@/lib/ownOrder';
import { report, logAct } from '@/lib/orders';
import { notify } from '@/lib/notify';
import { ok, handle, body, str } from '@/lib/api';
export const POST = handle(async (req, ctx) => {
  const { u, id } = await ownOrder(ctx); const note = str((await body(req)).note, 500);
  await update(d => { const x = d.orders.find(q => q.id === id); if (note) x.comments.push({ by: 'user', text: note, at: Date.now() }); logAct(d, u.id, `Konfirmasi pesanan #${id.slice(0, 8)} ke admin`); });
  const text = report((await db()), (await db()).orders.find(x => x.id === id), 'KONFIRMASI PEMBELI') + (note ? `\nCatatan pembeli: ${note}` : '');
  notify(text, 'konfirmasi');
  return ok({ text, wa: (await db()).settings.waAdmin });
});
