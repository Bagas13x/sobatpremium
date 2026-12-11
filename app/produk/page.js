import { db } from '@/lib/db';
import Split from '@/components/Split';
import ProductsClient from './ProductsClient';
export const metadata = { title: 'Semua Layanan' };
export default async function Page({ searchParams }) {
  const sp = await searchParams; const d = (await db());
  const pv = d.vouchers.reduce((m, v) => (v.active && !v.ownerId && (m[v.id] = { code: v.code }), m), {});
  return (
    <div className="wrap">
      <div className="page-head"><span className="eyebrow">Katalog lengkap</span><Split as="h1" className="h1" text="Semua Layanan" style={{ marginTop: 12 }} /></div>
      <ProductsClient products={d.products.map(p => ({ ...p, voucher: pv[p.voucherId] || null }))} initialCat={sp?.k || 'Semua'} />
    </div>
  );
}
