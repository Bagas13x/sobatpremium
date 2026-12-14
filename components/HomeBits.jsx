'use client';
import { useEffect, useRef, useState } from 'react';
import { ILeft, IRight } from './Icons';
import Media from './Media';
import { modal } from '@/lib/client';
import { mediaDisplaySrc } from '@/lib/media-url';

export function PromoBar({ promos }) {
  const [i, setI] = useState(0);
  useEffect(() => { if (promos.length < 2) return; const t = setInterval(() => setI(x => (x + 1) % promos.length), 4200); return () => clearInterval(t); }, [promos.length]);
  if (!promos.length) return null;
  const go = d => setI(x => (x + d + promos.length) % promos.length);
  return (
    <div className="pillbar"><button aria-label="Sebelumnya" onClick={() => go(-1)}><ILeft /></button>
      <div className="center"><div className="pill-track" style={{ transform: `translateX(-${i * 100}%)` }}>{promos.map(p => <div className="msg" key={p.o}>{p.t} <span className="oval">{p.o}</span> {p.a}</div>)}</div></div>
      <button aria-label="Berikutnya" onClick={() => go(1)}><IRight /></button></div>
  );
}
export function DragRow({ children, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; let down = false, sx = 0, sl = 0, moved = false;
    const d = e => { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = el.scrollLeft; el.classList.add('drag'); };
    const u = () => { down = false; el.classList.remove('drag'); };
    const m = e => { if (!down) return; const dx = e.clientX - sx; if (Math.abs(dx) > 4) moved = true; el.scrollLeft = sl - dx; };
    const c = e => { if (moved) { e.preventDefault(); e.stopPropagation(); } };
    el.addEventListener('pointerdown', d); addEventListener('pointerup', u); el.addEventListener('pointermove', m); el.addEventListener('click', c, true);
    return () => { el.removeEventListener('pointerdown', d); removeEventListener('pointerup', u); el.removeEventListener('pointermove', m); el.removeEventListener('click', c, true); };
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}
export function Popup({ p }) {
  useEffect(() => {
    if (!p?.active) return; let seen = null; try { seen = sessionStorage.getItem('sp_popup'); sessionStorage.setItem('sp_popup', '1'); } catch { }
    if (seen) return;
    const t = setTimeout(() => {
      const mediaSrc = mediaDisplaySrc(p.media?.src);
      const mediaHtml = mediaSrc ? (p.media.type === 'video' ? `<video src="${mediaSrc}" autoplay muted loop playsinline style="width:100%;height:100%;object-fit:cover"></video>` : `<img src="${mediaSrc}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover">`) : '';
      const m = modal({ title: p.title, html: `${mediaHtml ? `<div style="border-radius:22px;overflow:hidden;margin-bottom:14px;aspect-ratio:16/10">${mediaHtml}</div>` : ''}<p style="font-size:16px"></p><a class="btn btn-blue btn-block" style="margin-top:16px" href="#" data-go></a>` });
      m.body.querySelector('p').textContent = p.text; const a = m.body.querySelector('[data-go]'); a.textContent = p.button || 'Lihat';
      a.onclick = e => { e.preventDefault(); m.close(); window.location.href = p.link || '/produk'; };
    }, 1200);
    return () => clearTimeout(t);
  }, [p]);
  return null;
}
