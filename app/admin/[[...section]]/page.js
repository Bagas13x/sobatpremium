import { redirect } from 'next/navigation';
import Link from 'next/link';
import { currentUser } from '@/lib/auth';
import AdminClient from './AdminClient';
export const metadata = { title: 'Dashboard Admin' };
export default async function Page({ params }) {
  const u = await currentUser();
  if (!u) redirect('/login?next=/admin');
  if (u.role !== 'admin') return <div className="wrap empty" style={{ padding: '80px 0' }}><p className="h3">Khusus admin</p><p>Akunmu tidak punya akses ke dashboard.</p><Link href="/" className="btn btn-blue" style={{ marginTop: 16 }}>Ke beranda</Link></div>;
  const sec = (await params).section?.[0] || 'dashboard';
  return <AdminClient section={sec} meId={u.id} />;
}
