import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import Media from '@/components/Media';
import Split from '@/components/Split';
export const dynamic = 'force-dynamic';
export async function generateMetadata({ params }) { const { id } = await params; const x = (await db()).infos.find(i => i.id === id); return { title: x?.title || 'Sobat Premium' }; }
export default async function Page({ params }) {
  const { id } = await params; const x = (await db()).infos.find(i => i.id === id); if (!x) notFound();
  return <div className="narrow" style={{ padding: '20px 0 60px' }}><Link href="/news" className="btn btn-ghost btn-sm">Semua Sobat News</Link>
    <Split as="h1" className="h2" text={x.title} style={{ margin: '28px 0 20px' }} />
    {x.media?.src && <div className="pd-media" style={{ marginBottom: 24 }}><Media m={x.media} title={x.title} /></div>}
    <p style={{ fontSize: 18, whiteSpace: 'pre-line' }}>{x.desc}</p></div>;
}
