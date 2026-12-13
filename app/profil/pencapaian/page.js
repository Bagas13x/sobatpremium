import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { getUserBadges } from '@/lib/badges';
import { BadgeProgressPanel } from '@/components/BadgeUI';

export const metadata = { title: 'Pencapaian' };

export default async function AchievementsPage() {
  const user = await currentUser();
  if (!user) redirect('/login?next=/profil/pencapaian');
  const data = await db();
  return <div className="narrow" style={{ paddingBottom: 60 }}>
    <div className="page-bar"><h1 style={{ fontFamily: 'var(--f-body)', fontWeight: 800, fontSize: 'clamp(30px,4vw,42px)' }}>Pencapaian</h1><Link href="/profil" className="btn btn-soft">Kembali ke profil</Link></div>
    <BadgeProgressPanel badges={getUserBadges(user, data)} />
  </div>;
}