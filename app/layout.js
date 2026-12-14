import './globals.css';
import { Suspense } from 'react';
import { db, isSupabaseUnavailable, offlineData } from '@/lib/db';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import PageFX from '@/components/PageFX';
import Gate from '@/components/Gate';
import FirebaseAnalytics from '@/components/FirebaseAnalytics';
import PWARegister from '@/components/PWARegister';
import SiteInteractionGuard from '@/components/SiteInteractionGuard';
import CloudFX from '@/components/CloudFX';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: { default: 'Sobat Premium — Aplikasi Premium Harga Pelajar', template: '%s · Sobat Premium' },
  description: 'Pilih aplikasi premium buat kuliah, kerja, atau hiburan. Bayar pakai QRIS, lalu pantau pesananmu dengan mudah.',
  icons: { icon: '/app-icon-192.jpg', apple: '/app-icon-192.jpg' },
  appleWebApp: { capable: true, title: 'Sobat', statusBarStyle: 'default' }
};
export const viewport = { themeColor: '#3A55C4', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function RootLayout({ children }) {
  let d;
  try { d = await db(); }
  catch (error) {
    console.error('[layout] Gagal memuat data live; situs memakai katalog read-only.', error);
    d = offlineData();
  }
  const showStoreWarning = isSupabaseUnavailable();
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Gochi+Hand&family=Sora:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <CloudFX />
        {showStoreWarning && <div role="status" aria-live="polite" style={{ position: 'relative', zIndex: 100, padding: '10px 16px', background: '#fff1c8', color: '#553b00', textAlign: 'center', fontSize: 13, fontWeight: 600 }}>
          Supabase lagi padat atau koneksinya bermasalah. Input dan pesanan sementara ditahan dulu ya, Sobat.
        </div>}
        <Header menu={d.menu} label={d.settings.menuLabel} storeName={d.settings.storeName} />
        <main id="view">{children}</main>
        <Gate hideOn={['/admin', '/struk']}><Footer links={d.footerLinks} storeName={d.settings.storeName} settings={d.settings} /></Gate>
        <Suspense fallback={null}><PageFX /><FirebaseAnalytics /></Suspense>
        <PWARegister />
        <SiteInteractionGuard />
      </body>
    </html>
  );
}
