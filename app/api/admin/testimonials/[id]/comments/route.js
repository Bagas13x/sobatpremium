import { randomInt } from 'node:crypto';
import { update } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body, str } from '@/lib/api';
import { sid } from '@/lib/format';
import { PROFILE_AVATARS } from '@/lib/profile-avatars';

export const POST = handle(async (req, ctx) => {
  const admin = await requireAdmin(); const { id } = await ctx.params; const b = await body(req);
  const name = str(b.name, 60), text = str(b.text, 400), userId = str(b.userId, 100);
  if (!name || !text) return fail('Nama dan komentar wajib diisi');
  const result = await update(d => {
    if (!d.testimonials.some(t => t.id === id)) return 'missing-testimonial';
    if (userId && !d.users.some(u => u.id === userId)) return 'missing-user';
    d.comments.push({ id: sid(), tid: id, userId, name, text, parentId: '', avatar: PROFILE_AVATARS[randomInt(PROFILE_AVATARS.length)], at: Date.now() });
    logAct(d, admin.id, `Admin menambahkan komentar testimoni #${id.slice(0, 8)}`);
    return 'created';
  });
  if (result === 'missing-testimonial') return fail('Testimoni tidak ditemukan', 404);
  if (result === 'missing-user') return fail('Akun tidak ditemukan', 404);
  return ok({});
});

export const DELETE = handle(async (req, ctx) => {
  const admin = await requireAdmin(); const { id } = await ctx.params;
  const commentId = new URL(req.url).searchParams.get('commentId');
  const deleted = await update(d => {
    const comment = d.comments.find(c => c.id === commentId && c.tid === id);
    if (!comment) return false;
    d.comments = d.comments.map(c => c.parentId === commentId ? { ...c, parentId: comment.parentId || '' } : c).filter(c => c.id !== commentId);
    logAct(d, admin.id, `Admin menghapus komentar testimoni #${id.slice(0, 8)}`);
    return true;
  });
  return deleted ? ok({}) : fail('Komentar tidak ditemukan', 404);
});