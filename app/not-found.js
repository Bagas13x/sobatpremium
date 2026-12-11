import Link from 'next/link';
import { Starburst } from '@/components/Icons';
export default function NotFound() {
  return <div className="wrap empty" style={{ padding: '80px 0' }}><div className="star" style={{ position: 'relative', width: 120, height: 120, margin: '0 auto' }}><Starburst /></div><h1 className="h1" style={{ marginTop: 20 }}>404</h1><p className="h3">Halaman tidak ditemukan</p><Link href="/" className="btn btn-blue" style={{ marginTop: 20 }}>Ke beranda</Link></div>;
}
