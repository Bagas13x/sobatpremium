import { db } from '@/lib/db';
import Split from '@/components/Split';
import { NewsCard } from '@/components/Cards';
export const metadata = { title: 'Sobat News' };
export default async function Page() {
  const list = [...(await db()).news].sort((a, b) => b.createdAt - a.createdAt);
  return <div className="wrap"><div className="page-head"><Split as="h1" className="h1" text="Sobat News" /></div>
    <div className="grid-news" style={{ marginBottom: 50 }}>{list.map(n => <NewsCard key={n.id} n={n} />)}</div></div>;
}
