import { update } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { requireAdmin, requireAdminSection } from '@/lib/auth';
import { COLLECTIONS, clean } from '@/lib/collections';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body } from '@/lib/api';
function refreshInfoPages(col) {
  if (col !== 'infos') return;
  revalidatePath('/', 'page');
  revalidatePath('/news', 'page');
  revalidatePath('/news/[id]', 'page');
  revalidatePath('/informasi', 'page');
  revalidatePath('/informasi/[id]', 'page');
}
export const PUT = handle(async (req, ctx) => {
  const { col, id } = await ctx.params; const a = col === 'badges' ? await requireAdminSection('badge') : col === 'users' ? await requireAdminSection('user') : await requireAdmin(); if (!COLLECTIONS[col]) return fail('Koleksi tidak dikenal', 404);
  const b = await body(req);
  if (b.move) { // ubah urutan
    await update(d => { const L = d[col], i = L.findIndex(x => x.id === id), j = i + (b.move > 0 ? 1 : -1); if (i >= 0 && j >= 0 && j < L.length) [L[i], L[j]] = [L[j], L[i]]; });
    refreshInfoPages(col);
    return ok({});
  }
  const data = clean(col, b, false);
  const item = await update(d => {
    const it = d[col].find(x => x.id === id); if (!it) return null;
    if (col === 'vouchers' && data.code && d.vouchers.some(v => v.id !== id && v.code === data.code)) throw new Error('Kode voucher sudah ada');
    Object.assign(it, data, { updatedAt: Date.now() });
    if (col === 'products' && it.hero) d.products.forEach(p => { if (p !== it) p.hero = false; });
    logAct(d, a.id, `Admin mengubah ${COLLECTIONS[col].label}: ${it.title || it.name || it.code || it.label}`);
    return it;
  });
  refreshInfoPages(col);
  return item ? ok({ item }) : fail('Data tidak ditemukan', 404);
});
export const DELETE = handle(async (req, ctx) => {
  const { col, id } = await ctx.params; const a = col === 'badges' ? await requireAdminSection('badge') : col === 'users' ? await requireAdminSection('user') : await requireAdmin(); if (!COLLECTIONS[col]) return fail('Koleksi tidak dikenal', 404);
  const result = await update(d => {
    if (col === 'products' && d.orders.some(order => !order.paidAt && order.autoDelivery?.[id]?.length)) return { error: 'Produk masih memiliki order belum dibayar dengan stok yang direservasi.' };
    const n = d[col].length; d[col] = d[col].filter(x => x.id !== id); if (col === 'products') delete d.autoStocks?.[id]; if (col === 'vouchers') d.products.forEach(p => { if (p.voucherId === id) p.voucherId = ''; }); if (col === 'badges') { d.users.forEach(user => { user.badgeOverrides = (user.badgeOverrides || []).filter(badgeId => badgeId !== id); user.badgeShowcase = (user.badgeShowcase || []).filter(badgeId => badgeId !== id); }); d.badgeClaims = (d.badgeClaims || []).filter(claim => claim.badgeId !== id); } logAct(d, a.id, `Admin menghapus ${COLLECTIONS[col].label}`); return { deleted: d[col].length < n };
  });
  refreshInfoPages(col);
  return result.error ? fail(result.error) : result.deleted ? ok({}) : fail('Data tidak ditemukan', 404);
});
