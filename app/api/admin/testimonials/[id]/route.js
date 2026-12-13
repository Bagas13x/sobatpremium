import { db, update } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { sanitize } from '@/lib/sanitize';
import { plain } from '@/lib/format';
import { ok, fail, handle, body } from '@/lib/api';
export const PUT = handle(async (req, ctx) => {
  await requireAdmin(); const { id } = await ctx.params; const b = await body(req);
  if (b.edit) {
    const html = sanitize(b.html); if (plain(html).length < 8) return fail('Pesan testimoni minimal 8 karakter');
    const saved = await update(d => {
      const t = d.testimonials.find(x => x.id === id);
      if (!t) return 'missing';
      if (b.productId && !d.products.some(p => p.id === b.productId)) return 'invalid-product';
      t.html = html; t.likesCount = Math.max(0, Math.round(Number(b.likes) || 0)); t.views = Math.max(0, Math.round(Number(b.views) || 0));
      if (b.productId !== undefined) t.productId = String(b.productId || '');
      return 'saved';
    });
    if (saved === 'missing') return fail('Testimoni tidak ditemukan', 404);
    if (saved === 'invalid-product') return fail('Produk tidak ditemukan');
    return ok({});
  }
  await update(d => { const t = d.testimonials.find(x => x.id === id); if (t) t.status = t.status === 'tampil' ? 'sembunyi' : 'tampil'; }); return ok({});
});
export const DELETE = handle(async (req, ctx) => { await requireAdmin(); const { id } = await ctx.params; await update(d => { d.testimonials = d.testimonials.filter(x => x.id !== id); d.comments = d.comments.filter(c => c.tid !== id); }); return ok({}); });
