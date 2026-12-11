import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { currentUser, publicUser } from '@/lib/auth';
import { streakOf } from '@/lib/orders';
import StreakCard from '@/components/StreakCard';
import ProfileClient from './ProfileClient';
export const metadata = { title: 'Profil' };
export default async function Page() {
  const u = await currentUser(); if (!u) redirect('/login?next=/profil');
  const d = (await db());
  return <ProfileClient user={publicUser(u)} wa={d.settings.waAdmin}>
    <StreakCard streak={streakOf(structuredClone(u))} loggedIn target={d.settings.rewardTarget} reward={d.settings.rewardValue} vouchers={d.vouchers.filter(v => v.ownerId === u.id)} />
  </ProfileClient>;
}
