import { update } from '@/lib/db';
import { ok, fail, handle } from '@/lib/api';
export const POST = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const views = await update(d => {
    const testimonial = d.testimonials.find(item => item.id === id && item.status === 'tampil');
    if (!testimonial) return null;
    testimonial.views = Math.max(0, Math.round(Number(testimonial.views) || 0)) + 1;
    return testimonial.views;
  });
  return views === null ? fail('Testimoni tidak ditemukan', 404) : ok({ views });
});