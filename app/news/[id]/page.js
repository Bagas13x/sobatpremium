import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { fmtD } from '@/lib/format';
import Media from '@/components/Media';
import Split from '@/components/Split';
export async function generateMetadata({ params }) { const { id } = await params; const x = (await db()).news.find(i => i.id === id); return { title: x?.title || 'Sobat Premium' }; }
export default async function Page({ params }) {
  const { id: __id } = await params; const n = (await db()).news.find(x => x.id === __id); if (!n) notFound();
  return <div className="narrow" style={{ padding: '20px 0 60px' }}><Link href="/news" className="btn btn-ghost btn-sm">Semua berita</Link>
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 28 }}><span className="chip pink">{n.tag}</span><span className="muted">{fmtD(n.createdAt)}</span></div>
    <Split as="h1" className="h2" text={n.title} style={{ margin: '14px 0 20px' }} />
    <div className="pd-media" style={{ marginBottom: 24 }}><Media m={n.media} title={n.title} /></div>
    <p style={{ fontSize: 18, fontWeight: 600, marginBottom: 12 }}>{n.excerpt}</p><div className="rich" style={{ fontSize: 17 }} dangerouslySetInnerHTML={{ __html: n.content }} /></div>;
}
