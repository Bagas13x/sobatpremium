'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import RichEditor from '@/components/RichEditor';
import TestiCard from '@/components/TestiCard';
import { IStar, IX } from '@/components/Icons';
import { api, toast, uploadFile, modal, esc } from '@/lib/client';
import { plain } from '@/lib/format';

export default function TestiClient({ list, me, products }) {
  const router = useRouter(); const ed = useRef(null);
  const [rateOn, setRateOn] = useState(false), [rating, setRating] = useState(5), [pid, setPid] = useState(''), [photos, setPhotos] = useState([]), [story, setStory] = useState(''), [busy, setBusy] = useState(false);
  const [loadedDraftKey, setLoadedDraftKey] = useState('');
  const draftKey = me ? `sobat-premium:testimoni-draft:${me}` : '';
  const [sort, setSort] = useState('baru'), [fp, setFp] = useState('');
  useEffect(() => {
    if (!draftKey) return;
    try {
      const saved = window.localStorage.getItem(draftKey);
      if (saved) {
        const draft = JSON.parse(saved);
        if (!draft || typeof draft !== 'object' || Array.isArray(draft)) throw new Error('Format draft tidak valid.');
        const text = typeof draft.text === 'string' ? draft.text.slice(0, 20000) : '';
        setStory(text);
        ed.current?.setText(text);
        if (typeof draft.rateOn === 'boolean') setRateOn(draft.rateOn);
        if (Number.isInteger(draft.rating) && draft.rating >= 1 && draft.rating <= 5) setRating(draft.rating);
        if (typeof draft.pid === 'string' && products.some(p => p.id === draft.pid)) setPid(draft.pid);
        if (Array.isArray(draft.photos)) setPhotos(draft.photos.filter(p => typeof p === 'string').slice(0, 2));
      }
    } catch (e) {
      toast(`Draft lokal tidak dapat dimuat: ${e.message}`, 'err');
    }
    setLoadedDraftKey(draftKey);
  }, [draftKey, products]);
  useEffect(() => {
    if (!draftKey || loadedDraftKey !== draftKey) return;
    try {
      if (!story && !rateOn && !pid && photos.length === 0) {
        window.localStorage.removeItem(draftKey);
        return;
      }
      window.localStorage.setItem(draftKey, JSON.stringify({ text: story, rateOn, rating, pid, photos }));
    } catch (e) {
      toast(`Draft lokal tidak dapat disimpan: ${e.message}`, 'err');
    }
  }, [draftKey, loadedDraftKey, story, rateOn, rating, pid, photos]);
  const shown = useMemo(() => {
    let l = list.filter(t => !fp || t.productId === fp); if (sort === 'foto') l = l.filter(t => t.photos.length);
    return [...l].sort(sort === 'suka' ? (a, b) => (b.likes - b.dislikes) - (a.likes - a.dislikes) : sort === 'rating' ? (a, b) => (b.rating || 0) - (a.rating || 0) : (a, b) => b.createdAt - a.createdAt);
  }, [list, sort, fp]);
  const pick = () => {
    const m = modal({ title: 'Pilih Produk', html: `<div class="form-stack">${products.map(p => `<button class="btn btn-soft" style="justify-content:space-between;height:56px" data-pp="${p.id}"><span>${esc(p.title)}</span><span class="muted">${esc(p.category)}</span></button>`).join('')}<button class="btn btn-ghost" data-pp="">Tanpa produk</button></div>` });
    m.box.onclick = e => { const b = e.target.closest('[data-pp]'); if (!b) return; setPid(b.dataset.pp); m.close(); };
  };
  const addPhotos = async files => {
    setBusy(true);
    try { for (const f of [...files].slice(0, 2 - photos.length)) { const r = await uploadFile(f, 640, 100 * 1024); if (r?.type === 'image') setPhotos(p => [...p, r.src]); } } catch (e) { toast(e.message, 'err'); }
    setBusy(false);
  };
  const send = async () => {
    const html = ed.current.get(); if (plain(html).length < 8) return toast('Tulis setidaknya 8 karakter, ya.', 'err');
    setBusy(true);
    try { await api('/api/testimonials', { method: 'POST', body: { html, rating: rateOn ? rating : 0, productId: pid, photos } }); toast('Makasih sudah berbagi cerita!', 'ok'); ed.current.clear(); setStory(''); setPhotos([]); setPid(''); setRateOn(false); router.refresh(); }
    catch (e) { toast(e.message, 'err'); }
    setBusy(false);
  };
  return (
    <>
      {me ? <div className="panel" id="tulis" style={{ marginBottom: 30 }}><h3 className="h3" style={{ marginBottom: 14 }}>Ceritakan pengalamanmu</h3>
        <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>Draft tersimpan otomatis di perangkat ini.</p>
        <RichEditor ref={ed} plainOnly onTextChange={setStory} placeholder="Gimana pengalaman belanjamu? Ceritakan di sini." foot={<div className="editor-foot">
          <div><b>Rating:</b> <button type="button" className="btn-outline-soft" onClick={() => setRateOn(!rateOn)}>{rateOn ? 'Matikan Rating' : 'Aktifkan Rating'}</button>
            {rateOn && <span className="rate-pick">{[1, 2, 3, 4, 5].map(i => <button type="button" key={i} className={i <= rating ? 'on' : ''} onClick={() => setRating(i)} aria-label={`${i} bintang`}><IStar /></button>)}</span>}</div>
          <div><b>Produk:</b> <button type="button" className="link-blue" onClick={pick}>{pid ? products.find(p => p.id === pid)?.title : '+ Pilih Produk'}</button></div></div>} />
        <div className="upl-row">{photos.map((p, i) => <div className="th" key={p}><img src={p} alt="" /><button type="button" onClick={() => setPhotos(photos.filter((_, k) => k !== i))} aria-label="Hapus foto"><IX size={12} /></button></div>)}
          {photos.length < 2 && <label className="upl-add">{busy ? '...' : '+ Foto'}<input type="file" accept="image/*" multiple className="sr" onChange={e => addPhotos(e.target.files)} /></label>}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' }}><span className="muted" style={{ fontSize: 13 }}>Maks. 2 foto, dikompres hingga 640 px dan 100 KB per foto.</span><button className="btn btn-blue" disabled={busy} onClick={send}>Kirim cerita</button></div>
      </div> : <div className="panel" style={{ marginBottom: 30, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}><div><h3 className="h3">Punya cerita soal belanja di sini?</h3><p className="muted">Masuk dulu untuk berbagi cerita, memberi suka, dan berkomentar.</p></div><Link href="/login?next=/testimoni" className="btn btn-blue">Masuk untuk bercerita</Link></div>}
      <div className="t-filter"><div className="tabs">{[['baru', 'Terbaru'], ['suka', 'Paling disukai'], ['foto', 'Dengan foto'], ['rating', 'Rating tertinggi']].map(([k, l]) => <button key={k} className={'tab' + (k === sort ? ' on' : '')} onClick={() => setSort(k)}>{l}</button>)}</div>
        <select className="select" style={{ width: 'auto', borderRadius: 999, height: 42, marginLeft: 'auto' }} value={fp} onChange={e => setFp(e.target.value)} aria-label="Filter produk"><option value="">Semua produk</option>{products.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
      <div className="grid-testi" style={{ marginBottom: 50 }}>{shown.length ? shown.map(t => <TestiCard key={t.id} t={t} me={me} />) : <p className="empty">Belum ada cerita yang cocok. Coba filter lain, ya.</p>}</div>
    </>
  );
}
