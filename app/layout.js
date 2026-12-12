import './globals.css';
import { Suspense } from 'react';
import { db, isDatabaseReadOnly } from '@/lib/db';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import PageFX from '@/components/PageFX';
import Gate from '@/components/Gate';
import FirebaseAnalytics from '@/components/FirebaseAnalytics';
import MaintenanceScreen from '@/components/MaintenanceScreen';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: { default: 'Sobat Premium — Aplikasi Premium Harga Pelajar', template: '%s · Sobat Premium' },
  description: 'Pilih aplikasi premium buat kuliah, kerja, atau hiburan. Bayar pakai QRIS, lalu pantau pesananmu dengan mudah.',
  icons: { icon: '/media/logo.webp' }
};
export const viewport = { themeColor: '#3A55C4', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function RootLayout({ children }) {
  let d, readOnly = false;
  try { d = await db(); }
  catch (error) {
    console.error('[maintenance] Gagal memuat data aplikasi:', error);
    return <html lang="id"><body><MaintenanceScreen /></body></html>;
  }
  readOnly = isDatabaseReadOnly();
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Gochi+Hand&family=Sora:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        {readOnly && <div role="status" aria-live="polite" style={{ position: 'relative', zIndex: 100, padding: '10px 16px', background: '#fff1c8', color: '#553b00', textAlign: 'center', fontSize: 13, fontWeight: 600 }}>
          Lagi mode tampilan sementara karena database penuh. Katalog ini bukan data live dan stok ditutup; akun, pesanan, atau perubahan belum bisa disimpan dulu.
        </div>}
        <Header menu={d.menu} label={d.settings.menuLabel} storeName={d.settings.storeName} />
        <main id="view">{children}</main>
        <Gate hideOn={['/admin', '/struk']}><Footer links={d.footerLinks} storeName={d.settings.storeName} /></Gate>
        <Suspense fallback={null}><PageFX /><FirebaseAnalytics /></Suspense>
      </body>
    </html>
  );
}
