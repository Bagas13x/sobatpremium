import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { currentUser, publicUser } from '@/lib/auth';
import { streakOf } from '@/lib/orders';
import StreakCard from '@/components/StreakCard';
import ProfileClient from './ProfileClient';
export const metadata = { title: 'Profil' };
const safeReturn = value => typeof value === 'string' && /^\/[a-z]/i.test(value) && !value.startsWith('//') && !/^\/(login|daftar|profil)(?:\/|\?|$)/.test(value) ? value : '';
export default async function Page({ searchParams }) {
  const u = await currentUser(); if (!u) redirect('/login?next=/profil');
  const d = (await db());
  const returnTo = !u.phone ? safeReturn((await searchParams)?.next) : '';
  return <ProfileClient user={publicUser(u)} wa={d.settings.waAdmin} returnTo={returnTo}>
    <StreakCard streak={streakOf(structuredClone(u))} loggedIn target={d.settings.rewardTarget} reward={d.settings.rewardValue} vouchers={d.vouchers.filter(v => v.ownerId === u.id)} />
  </ProfileClient>;
}
