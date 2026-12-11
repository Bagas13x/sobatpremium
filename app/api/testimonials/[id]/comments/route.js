import { update } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body, str } from '@/lib/api';
import { sid } from '@/lib/format';
export const POST = handle(async (req, ctx) => {
  const u = await requireUser(); const { id } = await ctx.params; const text = str((await body(req)).text, 400);
  if (!text) return fail('Komentar kosong');
  const c = await update(d => { if (!d.testimonials.some(t => t.id === id)) return null; const c = { id: sid(), tid: id, userId: u.id, text, at: Date.now() }; d.comments.push(c); logAct(d, u.id, 'Mengomentari testimoni'); return c; });
  return c ? ok({ comment: c }) : fail('Testimoni tidak ditemukan', 404);
});
export const DELETE = handle(async (req, ctx) => {
  const u = await requireUser(); const cid = new URL(req.url).searchParams.get('cid');
  const done = await update(d => { const c = d.comments.find(x => x.id === cid); if (!c || (c.userId !== u.id && u.role !== 'admin')) return false; d.comments = d.comments.filter(x => x.id !== cid); return true; });
  return done ? ok({}) : fail('Tidak boleh menghapus komentar ini', 403);
});
