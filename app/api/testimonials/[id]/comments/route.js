import { update } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body, str } from '@/lib/api';
import { sid } from '@/lib/format';
export const POST = handle(async (req, ctx) => {
  const u = await requireUser(); const { id } = await ctx.params; const b = await body(req); const text = str(b.text, 400), parentId = str(b.parentId, 100);
  if (!text) return fail('Komentar kosong');
  const result = await update(d => {
    if (!d.testimonials.some(t => t.id === id)) return 'missing-testimonial';
    if (parentId && !d.comments.some(c => c.id === parentId && c.tid === id)) return 'missing-parent';
    const comment = { id: sid(), tid: id, userId: u.id, text, parentId, at: Date.now() };
    d.comments.push(comment); logAct(d, u.id, parentId ? 'Membalas komentar testimoni' : 'Mengomentari testimoni');
    return 'created';
  });
  if (result === 'missing-testimonial') return fail('Testimoni tidak ditemukan', 404);
  if (result === 'missing-parent') return fail('Komentar yang dibalas tidak ditemukan', 404);
  return ok({});
});
export const PUT = handle(async (req, ctx) => {
  const u = await requireUser(); const { id } = await ctx.params; const b = await body(req);
  if (u.role !== 'admin') return fail('Khusus admin', 403);
  const commentId = str(b.commentId, 100);
  if (!commentId) return fail('Komentar tidak ditemukan', 404);
  const done = await update(d => {
    const comment = d.comments.find(c => c.id === commentId && c.tid === id);
    if (!comment) return false;
    comment.pinned = !!b.pinned;
    logAct(d, u.id, comment.pinned ? 'Menandai komentar testimoni sebagai sematan' : 'Membatalkan sematan komentar testimoni');
    return true;
  });
  return done ? ok({}) : fail('Komentar tidak ditemukan', 404);
});
export const DELETE = handle(async (req, ctx) => {
  const u = await requireUser(); const { id } = await ctx.params; const cid = new URL(req.url).searchParams.get('cid');
  const done = await update(d => {
    const c = d.comments.find(x => x.id === cid && x.tid === id); if (!c || (c.userId !== u.id && u.role !== 'admin')) return false;
    d.comments = d.comments.map(x => x.parentId === cid ? { ...x, parentId: c.parentId || '' } : x).filter(x => x.id !== cid);
    return true;
  });
  return done ? ok({}) : fail('Tidak boleh menghapus komentar ini', 403);
});
