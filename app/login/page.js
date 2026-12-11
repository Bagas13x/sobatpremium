import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';
export const metadata = { title: 'Masuk' };
export default async function Page({ searchParams }) {
  const u = await currentUser(); const next = (await searchParams)?.next;
  if (u) redirect(typeof next === 'string' && /^\/[a-z]/i.test(next) && !next.startsWith('//') ? next : u.role === 'admin' ? '/admin' : '/profil');
  return <Suspense><AuthForm mode="login" /></Suspense>;
}
