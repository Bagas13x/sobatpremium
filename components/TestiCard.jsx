'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IStar, IUp, IDown, IBubble, IEye } from './Icons';
import { api, toast } from '@/lib/client';
import { fmtD } from '@/lib/format';
import { BadgeMarks } from './BadgeUI';

export function Stars({ n }) { return <span className="stars" aria-label={`${n} bintang`}>{[0, 1, 2, 3, 4].map(i => <span key={i} style={{ opacity: i < n ? 1 : .2 }}><IStar /></span>)}</span>; }
export default function TestiCard({ t, me, full = false }) {
  const router = useRouter();
  const [s, setS] = useState({ likes: t.likes, dislikes: t.dislikes, liked: !!me && t.likedBy.includes(me), disliked: !!me && t.dislikedBy.includes(me) });
  const [zoom, setZoom] = useState(null), [views, setViews] = useState(t.views);
  const viewedId = useRef('');
  useEffect(() => {
    if (!full || viewedId.current === t.id) return;
    viewedId.current = t.id;
    setViews(t.views);
    api(`/api/testimonials/${t.id}/view`, { method: 'POST' }).then(result => setViews(result.views)).catch(() => {});
  }, [full, t.id, t.views]);
  const react = async type => {
    if (!me) { toast('Masuk dulu untuk memberi reaksi'); return router.push('/login?next=' + encodeURIComponent(location.pathname)); }
    try { setS(await api(`/api/testimonials/${t.id}/react`, { method: 'POST', body: { type } })); } catch (e) { toast(e.message, 'err'); }
  };
  return (
    <>
      <article className={'card tcard' + (full ? '' : ' reveal')}>
        <div className="who"><img src={t.avatar || '/pwa-512.png'} alt="" /><div className="who-copy"><span className="testimonial-identity"><b>{t.author}</b>{t.admin && <svg className="verified-check" viewBox="0 0 20 20" role="img" aria-label="Admin terverifikasi"><circle cx="10" cy="10" r="9" /><path d="m5.5 10.2 3 3 6-6.4" /></svg>}<BadgeMarks badges={t.badges || []} compact /></span><small>{fmtD(t.createdAt)}{t.productTitle ? ' · ' + t.productTitle : ''}</small></div></div>
        {t.rating ? <Stars n={t.rating} /> : null}
        <div className="rich" style={{ marginTop: 8 }} dangerouslySetInnerHTML={{ __html: t.html }} />
        {t.photos.length > 0 && <div className={'t-photos' + (t.photos.length === 1 ? ' one' : '')}>{t.photos.map(p => <img key={p} src={p} alt="Foto testimoni" loading="lazy" onClick={() => setZoom(p)} />)}</div>}
        <div className="react">
          <button className={'rbtn' + (s.liked ? ' on' : '')} onClick={() => react('like')} aria-label="Suka"><IUp /><span>{s.likes}</span></button>
          <button className={'rbtn dis' + (s.disliked ? ' on' : '')} onClick={() => react('dislike')} aria-label="Tidak suka"><IDown /><span>{s.dislikes}</span></button>
          <span className="rbtn" style={{ color: '#7A8092', cursor: 'default' }} aria-label={`${views} tampilan`}><IEye /><span>{views}</span></span>
          {!full && <Link className="rbtn" href={`/testimoni/${t.id}`}><IBubble /><span>{t.ncom} komentar</span></Link>}
        </div>
      </article>
      {zoom && <div className="lightbox" onClick={e => e.target === e.currentTarget && setZoom(null)}><img src={zoom} alt="Pratinjau foto testimoni" /></div>}
    </>
  );
}
