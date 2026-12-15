import { mediaDisplaySrc } from '@/lib/media-url';
import DeferredVideo from './DeferredVideo';

// Media aman untuk server & client: video loop, gambar, atau sampul inisial.
const PALS = [['#3A55C4', '#F8D34A', '#fff'], ['#F2A7CF', '#27406B', '#141824'], ['#27406B', '#F2A7CF', '#fff'], ['#F8D34A', '#3A55C4', '#141824'], ['#D9452B', '#fff', '#fff'], ['#4295B0', '#F8D34A', '#fff']];
const hashStr = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
export function Cover({ title = 'SP', className = '' }) {
  const h = hashStr(title), [bg, ac, fg] = PALS[h % PALS.length];
  const ini = String(title).replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'SP';
  return (
    <svg className={'cover ' + className} viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label={title}>
      <rect width="400" height="400" fill={bg} />
      {h % 2 ? <><circle cx="330" cy="70" r="100" fill={ac} /><circle cx="60" cy="330" r="50" fill={ac} opacity=".7" /></> : <path d="M0 290 Q100 230 200 290 T400 290 V400 H0z" fill={ac} />}
      <text x="200" y="240" textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="150" fill={fg}>{ini}</text>
    </svg>
  );
}
export default function Media({ m, title = '', className = '', contain }) {
  const style = contain ? { objectFit: 'contain' } : undefined;
  if (m?.src && m.type === 'video') return <DeferredVideo className={className} src={mediaDisplaySrc(m.src)} style={style} />;
  if (Array.isArray(m?.photos) && m.photos.length > 1) return <div className={`media-gallery ${className}`.trim()}>{m.photos.slice(0, 2).map((src, i) => <img key={src} src={mediaDisplaySrc(src)} alt={title ? `${title} ${i + 1}` : ''} loading="lazy" decoding="async" referrerPolicy="no-referrer" style={style} />)}</div>;
  // eslint-disable-next-line @next/next/no-img-element
  if (m?.src) return <img className={className} src={mediaDisplaySrc(m.src)} alt={title} loading="lazy" decoding="async" referrerPolicy="no-referrer" style={style} />;
  return <Cover title={title} className={className} />;
}
