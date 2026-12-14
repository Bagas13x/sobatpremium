import { db, update } from '@/lib/db';
import { requireAdmin, requireAdminSection } from '@/lib/auth';
import { COLLECTIONS, clean } from '@/lib/collections';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body } from '@/lib/api';
import { sid } from '@/lib/format';
import { revalidatePath } from 'next/cache';
export const dynamic = 'force-dynamic';
function refreshInfoPages(col) {
  if (col !== 'infos') return;
  revalidatePath('/', 'page');
  revalidatePath('/news', 'page');
  revalidatePath('/news/[id]', 'page');
  revalidatePath('/informasi', 'page');
  revalidatePath('/informasi/[id]', 'page');
}
export const GET = handle(async (req, ctx) => { const { col } = await ctx.params; if (col === 'badges') await requireAdminSection('badge'); else if (col === 'users') await requireAdminSection('user'); else await requireAdmin(); if (!COLLECTIONS[col]) return fail('Koleksi tidak dikenal', 404); return ok({ items: (await db({ fresh: true }))[col] }); });
export const POST = handle(async (req, ctx) => {
  const { col } = await ctx.params; const a = col === 'badges' ? await requireAdminSection('badge') : col === 'users' ? await requireAdminSection('user') : await requireAdmin(); if (!COLLECTIONS[col]) return fail('Koleksi tidak dikenal', 404);
  const data = clean(col, await body(req), true);
  const item = await update(d => {
    if (col === 'vouchers' && d.vouchers.some(v => v.code === data.code)) throw new Error('Kode voucher sudah ada');
    const it = { id: sid(), createdAt: Date.now(), ...(COLLECTIONS[col].defaults || {}), ...data };
    if (col === 'products' && it.hero) d.products.forEach(p => p.hero = false);
    col === 'menu' || col === 'footerLinks' ? d[col].push(it) : d[col].unshift(it);
    logAct(d, a.id, `Admin menambah ${COLLECTIONS[col].label}: ${it.title || it.name || it.code || it.label}`);
    return it;
  });
  refreshInfoPages(col);
  return ok({ item });
});
