import { db, update } from '@/lib/db';
import { ownOrder } from '@/lib/ownOrder';
import { report, logAct } from '@/lib/orders';
import { notify } from '@/lib/notify';
import { ok, handle, body, str } from '@/lib/api';
export const POST = handle(async (req, ctx) => {
  const { u, id } = await ownOrder(ctx); const note = str((await body(req)).note, 500);
  await update(d => { const x = d.orders.find(q => q.id === id); if (note) x.comments.push({ by: 'user', text: note, at: Date.now() }); logAct(d, u.id, `Konfirmasi pesanan #${id.slice(0, 8)} ke admin`); });
  const data = await db();
  const text = report(data, data.orders.find(x => x.id === id), 'KONFIRMASI PEMBELI') + (note ? `\nCatatan Untuk Admin: ${note}` : '');
  await notify(text, 'konfirmasi');
  return ok({ text, wa: (await db()).settings.waAdmin });
});
