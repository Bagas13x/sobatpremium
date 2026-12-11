import { update } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, fail, handle, body } from '@/lib/api';
export const POST = handle(async (req, ctx) => {
  const u = await requireUser(); const { id } = await ctx.params; const like = (await body(req)).type === 'like';
  const r = await update(d => {
    const t = d.testimonials.find(x => x.id === id); if (!t) return null;
    const A = like ? t.likes : t.dislikes, B = like ? t.dislikes : t.likes;
    const i = A.indexOf(u.id); if (i >= 0) A.splice(i, 1); else { A.push(u.id); const j = B.indexOf(u.id); if (j >= 0) B.splice(j, 1); }
    return { likes: t.likes.length, dislikes: t.dislikes.length, liked: t.likes.includes(u.id), disliked: t.dislikes.includes(u.id) };
  });
  return r ? ok(r) : fail('Testimoni tidak ditemukan', 404);
});
