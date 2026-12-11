import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import Media from '@/components/Media';
import Split from '@/components/Split';
export default async function Page({ params }) {
  const { id: __id } = await params; const x = (await db()).infos.find(i => i.id === __id); if (!x) notFound();
  return <div className="narrow" style={{ padding: '20px 0 60px' }}><Link href="/informasi" className="btn btn-ghost btn-sm">Semua Sobat News</Link>
    <span className="chip" style={{ marginTop: 28 }}>{x.tag}</span><Split as="h1" className="h2" text={x.title} style={{ margin: '14px 0 20px' }} />
    {x.media?.src && <div className="pd-media" style={{ marginBottom: 24 }}><Media m={x.media} title={x.title} /></div>}
    <p style={{ fontSize: 18, whiteSpace: 'pre-line' }}>{x.desc}</p></div>;
}
