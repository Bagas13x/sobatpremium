import { db } from '@/lib/db';
import Split from '@/components/Split';
import { InfoCard } from '@/components/Cards';
export const metadata = { title: 'Sobat News' };
export const dynamic = 'force-dynamic';
export default async function Page() {
  const list = (await db()).infos;
  return <div className="wrap"><div className="page-head"><Split as="h1" className="h1" text="Sobat News" /></div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 50 }}>{list.map((x, i) => <InfoCard key={x.id} x={x} i={i} style={{ flex: '1 1 auto' }} />)}</div></div>;
}
