import { update } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, fail, handle, body } from '@/lib/api';
export const POST = handle(async (req, ctx) => {
  const u = await requireUser(); const { id } = await ctx.params; const like = (await body(req)).type === 'like';
  const r = await update(d => {
    const t = d.testimonials.find(x => x.id === id); if (!t) return null;
    t.likes ||= []; t.dislikes ||= [];
    const A = like ? t.likes : t.dislikes, B = like ? t.dislikes : t.likes;
    const i = A.indexOf(u.id), likes = Math.max(0, Math.round(Number(t.likesCount ?? t.likes.length) || 0));
    if (i >= 0) A.splice(i, 1);
    else { A.push(u.id); const j = B.indexOf(u.id); if (j >= 0) B.splice(j, 1); }
    if (like) t.likesCount = Math.max(0, likes + (i >= 0 ? -1 : 1));
    return { likes: t.likesCount ?? t.likes.length, dislikes: t.dislikes.length, liked: t.likes.includes(u.id), disliked: t.dislikes.includes(u.id) };
  });
  return r ? ok(r) : fail('Testimoni tidak ditemukan', 404);
});
