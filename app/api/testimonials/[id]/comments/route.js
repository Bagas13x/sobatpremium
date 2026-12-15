import { update } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body, str } from '@/lib/api';
import { sid } from '@/lib/format';
import { commentCooldownRemaining } from '@/lib/comments';
export const POST = handle(async (req, ctx) => {
  const u = await requireUser(); const { id } = await ctx.params; const b = await body(req); const text = str(b.text, 400), parentId = str(b.parentId, 100);
  if (!text) return fail('Komentar kosong');
  const photos = (Array.isArray(b.photos) ? b.photos : []).filter(p => typeof p === 'string' && /^\/api\/media\/[\w-]+\.(jpg|jpeg|png|webp|gif)$/i.test(p)).slice(0, 2);
  const result = await update(d => {
    if (!d.testimonials.some(t => t.id === id)) return 'missing-testimonial';
    if (parentId && !d.comments.some(c => c.id === parentId && c.tid === id)) return 'missing-parent';
    const now = Date.now();
    if (u.role !== 'admin') {
      const remaining = commentCooldownRemaining(d.comments, u.id, now);
      if (remaining > 0) return { kind: 'cooldown', seconds: Math.ceil(remaining / 1000) };
    }
    const comment = { id: sid(), tid: id, userId: u.id, text, parentId, photos, at: now };
    d.comments.push(comment); logAct(d, u.id, parentId ? 'Membalas komentar testimoni' : 'Mengomentari testimoni');
    return { kind: 'created' };
  });
  if (result === 'missing-testimonial') return fail('Testimoni tidak ditemukan', 404);
  if (result === 'missing-parent') return fail('Komentar yang dibalas tidak ditemukan', 404);
  if (result.kind === 'cooldown') return fail(`Kamu baru saja berkomentar. Coba lagi dalam ${result.seconds} detik.`, 429);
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
