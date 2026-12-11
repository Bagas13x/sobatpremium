'use client';
// Firebase Web SDK (Analytics) — dimuat malas di browser agar tidak memperlambat halaman.
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID
};
let an = null;
export default function FirebaseAnalytics() {
  const path = usePathname();
  useEffect(() => {
    if (!firebaseConfig.apiKey || !firebaseConfig.measurementId) return;
    let off = false;
    (async () => {
      const [{ initializeApp, getApps }, A] = await Promise.all([import('firebase/app'), import('firebase/analytics')]);
      if (off || !(await A.isSupported())) return;
      const app = getApps()[0] || initializeApp(firebaseConfig);
      an ||= A.getAnalytics(app);
      A.logEvent(an, 'page_view', { page_path: path, page_title: document.title });
    })().catch(() => {});
    return () => { off = true; };
  }, [path]);
  return null;
}
