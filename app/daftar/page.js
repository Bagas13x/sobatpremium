import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';
export const metadata = { title: 'Daftar' };
export default async function Page() { if (await currentUser()) redirect('/profil'); return <Suspense><AuthForm mode="register" /></Suspense>; }
