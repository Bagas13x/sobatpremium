import { ownOrder } from '@/lib/ownOrder';
import { notify } from '@/lib/notify';
import { report } from '@/lib/orders';
import { db } from '@/lib/db';
import { ok, fail, handle } from '@/lib/api';
const last = globalThis.__spBell ||= new Map();
export const POST = handle(async (req, ctx) => {
  const { o, u, id } = await ownOrder(ctx);
  if (Date.now() - (last.get(id) || 0) < 60000) return fail('Tunggu sebentar sebelum mengingatkan lagi', 429);
  last.set(id, Date.now());
  const data = await db();
  const latestNote = [...(o.comments || [])].reverse().find(comment => comment.by === 'user')?.text;
  const text = `${report(data, o, 'PENGINGAT ADMIN')}${latestNote ? `\nCatatan Untuk Admin: ${latestNote}` : ''}\n\nPembeli menunggu kabar dari admin.`;
  await notify(text, 'pengingat');
  return ok({});
});
