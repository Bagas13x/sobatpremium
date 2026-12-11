import { db } from '@/lib/db';
import Split from '@/components/Split';
import { InfoCard } from '@/components/Cards';
export const metadata = { title: 'Informasi' };
export default async function Page() {
  const d = (await db());
  return <div className="wrap"><div className="page-head"><span className="eyebrow">Pusat info</span><Split as="h1" className="h1" text="Semua Informasi" style={{ marginTop: 12 }} /></div>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginBottom: 50 }}>{d.infos.map((x, i) => <InfoCard key={x.id} x={x} i={i} style={{ flex: '1 1 auto' }} />)}</div></div>;
}
