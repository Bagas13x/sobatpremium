import { db } from '@/lib/db';
import { ok, handle } from '@/lib/api';
export const dynamic = 'force-dynamic';
// Info ringkas produk untuk troli (harga & stok terbaru dari server)
export const GET = handle(async req => {
  const ids = (new URL(req.url).searchParams.get('ids') || '').split(',').filter(Boolean);
  return ok({ products: (await db()).products.filter(p => !ids.length || ids.includes(p.id)).map(({ id, title, category, price, stock, duration, media }) => ({ id, title, category, price, stock, duration, media })) });
});
