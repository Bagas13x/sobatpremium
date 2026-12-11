'use client';
// Koin hero: depan = video/logo, belakang = logo kampus. Flip saat diarahkan/diklik,
// kembali saat kursor pergi, dan flip otomatis setiap N detik.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Media from './Media';
import { Starburst } from './Icons';
import { rp } from '@/lib/format';

export default function HeroCoin({ coin, hero }) {
  const [flip, setFlip] = useState(false); const [anim, setAnim] = useState(false);
  const hover = useRef(false), stage = useRef(null);
  const set = v => { setFlip(f => { if (f !== v) { setAnim(true); setTimeout(() => setAnim(false), 1100); } return v; }); };
  useEffect(() => {
    const sec = Math.max(3, +coin?.interval || 10) * 1000;
    const iv = setInterval(() => { if (hover.current || document.hidden) return; set(true); setTimeout(() => !hover.current && set(false), 3200); }, sec);
    return () => clearInterval(iv);
  }, [coin?.interval]);
  useEffect(() => { const v = stage.current?.querySelector('.coin-front video'); if (v && !flip) { v.play?.().catch(() => {}); } }, [flip]);
  const ring = ['SOBAT', 'PREMIUM', '•', 'HARGA', 'PELAJAR', '•', 'BELAJAR', '•', 'KERJA', '•', 'HIBURAN', '•'];
  const cols = ['#3A55C4', '#3A55C4', '#141824', '#F2A7CF', '#F2A7CF', '#141824', '#D9452B', '#141824', '#F8D34A', '#141824', '#3A55C4', '#141824'];
  return (
    <div className="hero-visual-wrap">
      <div className="hero-visual">
        <svg className="ring-text spin" viewBox="0 0 500 500" aria-hidden><defs><path id="ringHero" d="M250,250 m-222,0 a222,222 0 1,1 444,0 a222,222 0 1,1 -444,0" /></defs>
          <text><textPath href="#ringHero" textLength="1385" lengthAdjust="spacing">{ring.map((w, i) => <tspan key={i} fill={cols[i]}>{w} </tspan>)}</textPath></text></svg>
        <div ref={stage} className={'coin-stage' + (anim ? ' flipping' : '')} role="button" tabIndex={0} aria-label="Balik koin logo" aria-pressed={flip}
          onPointerEnter={e => { if (e.pointerType === 'mouse') { hover.current = true; set(true); } }}
          onPointerLeave={e => { if (e.pointerType === 'mouse') { hover.current = false; set(false); } }}
          onClick={e => { if (e.nativeEvent.pointerType !== 'mouse') set(!flip); }}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(!flip); } }}>
          <div className={'coin' + (flip ? ' flipped' : '')}>
            <div className="coin-edge" />
            <div className="coin-face coin-front"><Media m={coin?.front} title="Sobat Premium" /></div>
            <div className="coin-face coin-back"><Media m={coin?.back} title="Logo" /></div>
          </div>
          <div className="coin-shine" />
        </div>
        <div className="star" style={{ width: 86, height: 86, right: '2%', top: '4%' }} data-pop><Starburst /></div>
        <div className="star" style={{ width: 54, height: 54, left: '4%', top: '20%' }} data-pop><Starburst /></div>
      </div>
      <div className="hero-under">
        {coin?.label && <Link className="slide-pill" href={coin.link || '/produk'}>{coin.label}</Link>}
        {hero && <Link className="hero-product" href={`/produk/${hero.id}`} data-hover><div className="th"><Media m={hero.media} title={hero.title} /></div><div><span className="chip pink" style={{ height: 22, fontSize: 11 }}>Produk hero</span><b style={{ marginTop: 4 }}>{hero.title}</b><small>{rp(hero.price)} · {hero.duration}</small></div></Link>}
      </div>
    </div>
  );
}
