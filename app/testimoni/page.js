import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { pubT } from '@/lib/view';
import Split from '@/components/Split';
import TestiClient from './TestiClient';
export const metadata = { title: 'Testimoni' };
export default async function Page() {
  const d = (await db()), u = await currentUser();
  const list = d.testimonials.filter(t => t.status === 'tampil').map(t => pubT(d, t));
  const rated = list.filter(t => t.rating), avg = rated.length ? rated.reduce((a, t) => a + t.rating, 0) / rated.length : 0;
  return (
    <div className="wrap">
      <div className="page-head"><span className="eyebrow">Cerita pembeli</span><Split as="h1" className="h1" text="Testimoni" style={{ marginTop: 12 }} />
        <p className="muted" style={{ marginTop: 12, fontSize: 16 }}>{list.length} testimoni{avg ? ` · rata-rata ${avg.toFixed(1)} dari 5` : ''} · {list.reduce((a, t) => a + t.likes, 0)} suka</p></div>
      <TestiClient list={list} me={u?.id || null} products={d.products.map(p => ({ id: p.id, title: p.title, category: p.category }))} />
    </div>
  );
}
