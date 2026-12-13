import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { pubT } from '@/lib/view';
import { getUserBadges } from '@/lib/badges';
import TestiCard from '@/components/TestiCard';
import Comments from './Comments';
export default async function Page({ params }) {
  const { id } = await params; const d = (await db()), u = await currentUser();
  const t = d.testimonials.find(x => x.id === id && (x.status === 'tampil' || u?.role === 'admin')); if (!t) notFound();
  const cs = d.comments.filter(c => c.tid === id).sort((a, b) => (!!b.pinned - !!a.pinned) || a.at - b.at).map(c => { const cu = d.users.find(x => x.id === c.userId); return { ...c, name: c.name || cu?.username || 'Pengguna', avatar: c.avatar || cu?.avatar || '', admin: cu?.role === 'admin', badges: cu ? getUserBadges(cu, d).filter(badge => badge.earned && badge.selected).map(({ claimProof, claimStatus, ...badge }) => badge) : [] }; });
  const authorName = d.users.find(x => x.id === t.userId)?.username || t.name || 'pengunggah testimoni';
  return (
    <div className="narrow" style={{ padding: '10px 0 60px' }}><Link href="/testimoni" className="btn btn-ghost btn-sm">Semua testimoni</Link>
      <div style={{ marginTop: 18 }}><TestiCard t={pubT(d, t)} me={u?.id} full /></div>
      <Comments tid={id} list={cs} me={u ? { id: u.id, admin: u.role === 'admin' } : null} authorName={authorName} />
    </div>
  );
}
