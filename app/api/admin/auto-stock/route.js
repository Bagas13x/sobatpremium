import { update } from '@/lib/db';
import { requireAdminSection } from '@/lib/auth';
import { ok, fail, handle, body } from '@/lib/api';
import { logAct } from '@/lib/orders';
export const dynamic = 'force-dynamic';

export const PUT = handle(async req => {
  const admin = await requireAdminSection('stok'), b = await body(req), productId = String(b.productId || '');
  if (!productId) return fail('Pilih produk terlebih dahulu');
  const lines = String(b.text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length > 500) return fail('Maksimal 500 baris stok per produk');
  if (lines.some(line => line.length > 800)) return fail('Setiap baris stok maksimal 800 karakter');
  if (Buffer.byteLength(lines.join('\n'), 'utf8') > 450_000) return fail('Total teks stok terlalu besar');
  const result = await update(d => {
    const product = d.products.find(item => item.id === productId);
    if (!product) return { error: 'Produk tidak ditemukan' };
    d.autoStocks ||= {};
    if (b.enabled === false) {
      if (d.orders.some(order => !order.paidAt && order.autoDelivery?.[productId]?.length)) return { error: 'Ada order belum dibayar yang sedang memakai stok ini. Batalkan order tersebut sebelum mematikan stok otomatis.' };
      const remaining = product.stock + (Object.hasOwn(d.autoStocks, productId) ? d.autoStocks[productId].length : 0);
      delete d.autoStocks[productId];
      product.stock = remaining;
      logAct(d, admin.id, `Mematikan stok otomatis ${product.title}`);
      return { stock: remaining, enabled: false };
    }
    if (!Object.hasOwn(d.autoStocks, productId) && d.orders.some(order => !order.paidAt && !['dibatalkan', 'kedaluwarsa'].includes(order.status) && order.items.some(item => item.pid === productId))) {
      return { error: 'Selesaikan atau batalkan order lama produk ini sebelum mengaktifkan stok otomatis.' };
    }
    d.autoStocks[productId] = lines;
    logAct(d, admin.id, `Memperbarui stok otomatis ${product.title}: ${lines.length} tersisa`);
    return { stock: product.stock + lines.length, manualStock: product.stock, enabled: true };
  });
  return result.error ? fail(result.error, 404) : ok(result);
});