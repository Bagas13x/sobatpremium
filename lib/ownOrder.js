import 'server-only';
import { db } from './db';
import { requireUser, HttpError } from './auth';
export async function ownOrder(ctx) {
  const { id } = await ctx.params; const u = await requireUser();
  const o = (await db()).orders.find(x => x.id === id);
  if (!o || (o.userId !== u.id && u.role !== 'admin')) throw new HttpError(404, 'Pesanan tidak ditemukan');
  return { u, o, id };
}
