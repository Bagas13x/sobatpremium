import { db } from '@/lib/db';
import { ok, handle } from '@/lib/api';
import { availableStock, hasAutoStock } from '@/lib/auto-stock';
export const dynamic = 'force-dynamic';
// Info ringkas produk untuk troli (harga & stok terbaru dari server)
export const GET = handle(async req => {
  const ids = (new URL(req.url).searchParams.get('ids') || '').split(',').filter(Boolean);
  const data = await db();
  return ok({ products: data.products.filter(p => !p.hidden && (!ids.length || ids.includes(p.id))).map(product => ({ id: product.id, title: product.title, category: product.category, price: product.price, stock: availableStock(data, product), autoStock: hasAutoStock(data, product.id), duration: product.duration, media: product.media })) });
});
