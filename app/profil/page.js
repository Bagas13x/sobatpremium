import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { currentUser, publicUser } from '@/lib/auth';
import { streakOf } from '@/lib/orders';
import { getPublicEarnedBadges } from '@/lib/badges';
import StreakCard from '@/components/StreakCard';
import ProfileClient from './ProfileClient';
export const metadata = { title: 'Profil' };
const safeReturn = value => typeof value === 'string' && /^\/[a-z]/i.test(value) && !value.startsWith('//') && !/^\/(login|daftar)(?:\/|\?|$)/.test(value) && (!/^\/profil(?:\/|\?|$)/.test(value) || /^\/profil\/pencapaian(?:[/?#]|$)/.test(value)) ? value : '';
export default async function Page({ searchParams }) {
  const u = await currentUser(); if (!u) redirect('/login?next=/profil');
  const d = (await db());
  const badges = getPublicEarnedBadges(u, d);
  const returnTo = !u.phone ? safeReturn((await searchParams)?.next) : '';
  const adminTestimonials = u.role === 'admin' ? d.testimonials.map(t => ({
    id: t.id,
    name: d.users.find(x => x.id === t.userId)?.username || t.name || 'Pengguna',
    comments: d.comments.filter(c => c.tid === t.id).map(c => ({
      id: c.id, text: c.text, name: c.name || d.users.find(x => x.id === c.userId)?.username || 'Pengguna', pinned: !!c.pinned
    }))
  })).filter(t => t.comments.length) : [];
  return <ProfileClient user={publicUser(u)} badges={badges} wa={d.settings.waAdmin} returnTo={returnTo} avatarCatalog={d.avatarCatalog || []} adminTestimonials={adminTestimonials}>
    <StreakCard streak={streakOf(structuredClone(u))} loggedIn target={d.settings.rewardTarget} reward={d.settings.rewardValue} vouchers={d.vouchers.filter(v => v.ownerId === u.id)} />
  </ProfileClient>;
}
