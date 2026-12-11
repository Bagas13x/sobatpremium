import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { currentUser, publicUser } from '@/lib/auth';
import { strip } from '@/lib/orders';
import StatusClient from './StatusClient';
export const metadata = { title: 'Status Pemesanan' };
export default async function Page() {
  const u = await currentUser(); if (!u) redirect('/login?next=/status');
  const d = (await db()); const all = d.orders.filter(o => o.userId === u.id);
  return <StatusClient user={publicUser(u)} orders={all.filter(o => !o.hidden).map(strip)} stats={{ total: all.length, proses: all.filter(o => o.status === 'diproses').length, lunas: all.filter(o => o.paidAt).length, belum: all.filter(o => o.status === 'belum_bayar').length, spent: all.filter(o => o.paidAt).reduce((a, o) => a + o.total, 0) }} wa={d.settings.waAdmin} rewardValue={d.settings.rewardValue} />;
}
