import { update } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { sanitize } from '@/lib/sanitize';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body } from '@/lib/api';
import { plain, sid } from '@/lib/format';
export const POST = handle(async req => {
  const u = await requireUser(); const b = await body(req);
  const html = sanitize(b.html); if (plain(html).length < 8) return fail('Tulis minimal 8 karakter');
  const photos = (Array.isArray(b.photos) ? b.photos : []).filter(p => typeof p === 'string' && /^\/api\/media\/[\w-]+\.(jpg|jpeg|png|webp|gif)$/i.test(p)).slice(0, 2);
  const t = await update(d => {
    const t = { id: sid(), userId: u.id, name: u.username, html, rating: Math.max(0, Math.min(5, Math.round(+b.rating || 0))), productId: d.products.some(p => p.id === b.productId) ? b.productId : '', photos, likes: [], dislikes: [], status: 'tampil', createdAt: Date.now() };
    d.testimonials.unshift(t); logAct(d, u.id, 'Menulis testimoni'); return t;
  });
  return ok({ testimonial: t });
});
