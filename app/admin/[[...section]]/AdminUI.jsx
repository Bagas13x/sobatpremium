'use client';
// Komponen form & tabel generik untuk admin.
import { useEffect, useRef, useState } from 'react';
import Media from '@/components/Media';
import RichEditor from '@/components/RichEditor';
import { IX, IPlus, IEdit } from '@/components/Icons';
import { api, toast, confirmBox, uploadFile } from '@/lib/client';

export function Modal({ title, wide, className = '', onClose, children }) {
  useEffect(() => { window.__lenis?.stop(); const k = e => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); return () => { document.removeEventListener('keydown', k); if (!document.querySelector('.modal-wrap')) window.__lenis?.start(); }; }, [onClose]);
  return <div className="modal-wrap" onMouseDown={e => e.target === e.currentTarget && onClose()}><div className={'modal' + (wide ? ' wide' : '') + (className ? ' ' + className : '')} role="dialog" aria-modal="true" data-lenis-prevent><div className="modal-head"><h3>{title}</h3><button className="modal-x" onClick={onClose} aria-label="Tutup"><IX /></button></div><div className="modal-body">{children}</div></div></div>;
}
export function MediaField({ value, onChange, accept = 'image/*,video/*', label }) {
  const [busy, setBusy] = useState(false);
  const photos = value?.type === 'image' ? (Array.isArray(value.photos) && value.photos.length ? value.photos : [value.src].filter(Boolean)) : [];
  const setLink = src => {
    const url = src.trim();
    if (!url) return onChange(null);
    const type = /\.(mp4|webm)(?:[?#].*)?$/i.test(url) ? 'video' : 'image';
    onChange({ type, src: url, ...(type === 'image' ? { photos: [url] } : {}) });
  };
  const pick = async e => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    try {
      const videos = files.filter(file => file.type.startsWith('video/'));
      if (videos.length) {
        if (files.length !== 1) throw new Error('Unggah satu video saja per media.');
        onChange(await uploadFile(videos[0]));
      } else {
        const remaining = 2 - photos.length;
        if (remaining < 1) throw new Error('Maksimal dua foto per media. Hapus media lama untuk menggantinya.');
        const selected = files.slice(0, remaining), uploaded = [];
        for (const file of selected) {
          if (!file.type.startsWith('image/')) throw new Error('Pilih foto atau satu video.');
          const media = await uploadFile(file);
          if (media?.type !== 'image') throw new Error('Pilih file foto.');
          uploaded.push(media.src);
        }
        const nextPhotos = [...photos, ...uploaded].slice(0, 2);
        onChange({ type: 'image', src: nextPhotos[0], photos: nextPhotos });
        if (files.length > remaining) toast('Maksimal dua foto per media.', 'err');
      }
    } catch (er) { toast(er.message, 'err'); }
    finally { setBusy(false); }
  };
  return <div className="field" style={{ gridColumn: '1/-1' }}><span className="lbl">{label}</span>
    <label className="media-drop"><span className="pv">{busy ? 'Mengunggah...' : value?.src ? <Media m={value} title="" /> : 'Belum ada'}</span><span><b>Unggah foto / video</b><br /><span className="muted" style={{ fontSize: 13 }}>Pilih maks. 2 foto atau 1 video. Foto dikompres hingga 512 KB; video senyap dikompres jika browser mendukung, video bersuara tetap asli. Batas 1 MB per file.</span></span><input type="file" className="sr" accept={accept} multiple onChange={pick} /></label>
    <span className="muted" style={{ fontSize: 13, marginTop: 8 }}>Atau pakai link langsung foto/video. Catbox: gunakan Direct Link dari files.catbox.moe, bukan link album.</span>
    <input className="input" type="text" inputMode="url" autoComplete="url" aria-label={`Link media ${label || ''}`} placeholder="https://files.catbox.moe/... atau /path-media" value={value?.src || ''} onChange={e => setLink(e.target.value)} onBlur={e => { const url = e.target.value.trim(); if (url && !/^(https?:\/\/|\/)/i.test(url)) { onChange(null); toast('Link media harus diawali https:// atau /', 'err'); } }} />
    {value?.src && <button type="button" className="btn btn-soft btn-xs" style={{ alignSelf: 'flex-start' }} onClick={() => onChange(null)}>Hapus media</button>}</div>;
}
function Field({ f, v, set }) {
  const id = 'f_' + f.k, lab = <label htmlFor={id}>{f.l}{f.req && <span className="req"> *</span>}</label>, full = !f.half ? { gridColumn: '1/-1' } : undefined;
  switch (f.t) {
    case 'text': case 'number': case 'date': return <div className="field" style={full}>{lab}<input className="input" id={id} type={f.t} value={v ?? ''} min={f.min} placeholder={f.ph} required={f.req} onChange={e => set(f.t === 'number' ? e.target.value : e.target.value)} /></div>;
    case 'datalist': return <div className="field" style={full}>{lab}<input className="input" id={id} list={id + 'l'} value={v ?? ''} required={f.req} onChange={e => set(e.target.value)} /><datalist id={id + 'l'}>{f.opts.map(o => <option key={o} value={o} />)}</datalist></div>;
    case 'select': return <div className="field" style={full}>{lab}<select className="select" id={id} value={v ?? ''} onChange={e => set(e.target.value)}>{f.opts.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></div>;
    case 'textarea': return <div className="field" style={{ gridColumn: '1/-1' }}>{lab}<textarea className="textarea" id={id} value={v ?? ''} required={f.req} onChange={e => set(e.target.value)} /></div>;
    case 'check': return <label className="check" style={{ gridColumn: '1/-1' }}><input type="checkbox" checked={!!v} onChange={e => set(e.target.checked)} /> {f.l}</label>;
    case 'media': return <MediaField value={v} onChange={set} accept={f.accept} label={f.l} />;
    case 'lines': return <div className="field" style={{ gridColumn: '1/-1' }}>{lab}<textarea className="textarea" id={id} style={{ minHeight: 150 }} placeholder={f.ph} value={(v || []).map(c => typeof c === 'string' ? c : `${c.label} | ${c.link}`).join('\n')} onChange={e => set(e.target.value.split('\n'))} /><span className="muted" style={{ fontSize: 12.5 }}>{f.help}</span></div>;
    default: return null;
  }
}
export function CrudForm({ cfg, item, onDone, onClose }) {
  const isNew = !item?.id; const [v, setV] = useState(() => ({ ...cfg.def?.(), ...(item || {}) })); const [busy, setBusy] = useState(false); const rich = useRef({});
  const submit = async e => {
    e.preventDefault(); setBusy(true);
    const body = { ...v };
    cfg.fields.forEach(f => { if (f.t === 'number') body[f.k] = Number(body[f.k]) || 0; if (f.t === 'rich') body[f.k] = rich.current[f.k]?.get(); if (f.t === 'lines') body[f.k] = (body[f.k] || []).map(x => typeof x === 'string' ? x : `${x.label} | ${x.link}`).map(x => x.trim()).filter(Boolean).map(x => { const [label, link = '/'] = x.split('|').map(s => s.trim()); return { label, link }; }); });
    const miss = cfg.fields.find(f => f.req && f.t === 'media' && !body[f.k]); if (miss) { setBusy(false); return toast(miss.l + ' wajib diisi', 'err'); }
    try { await api(`/api/admin/${cfg.col}${isNew ? '' : '/' + item.id}`, { method: isNew ? 'POST' : 'PUT', body }); toast(isNew ? 'Data ditambahkan' : 'Perubahan disimpan', 'ok'); onDone(); }
    catch (er) { toast(er.message, 'err'); setBusy(false); }
  };
  return <Modal title={(isNew ? cfg.add : 'Edit ' + cfg.title)} wide onClose={onClose}>
    <form className="grid-2" onSubmit={submit}>
      {cfg.fields.map(f => f.t === 'rich' ? <div key={f.k} className="field" style={{ gridColumn: '1/-1' }}><span className="lbl">{f.l}</span><RichEditor ref={r => (rich.current[f.k] = r)} initial={v[f.k] || ''} /></div> : <Field key={f.k} f={f} v={v[f.k]} set={x => setV(o => ({ ...o, [f.k]: x }))} />)}
      <div style={{ gridColumn: '1/-1', display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 6 }}><button type="button" className="btn btn-soft" onClick={onClose}>Batal</button><button className="btn btn-blue" disabled={busy}>{busy ? 'Menyimpan...' : isNew ? cfg.add : 'Simpan perubahan'}</button></div>
    </form>
  </Modal>;
}
export function CrudSection({ cfg, items, reload, head }) {
  const [q, setQ] = useState(''); const [edit, setEdit] = useState(null);
  const rows = items.filter(x => JSON.stringify([x.title, x.name, x.code, x.label, x.category, x.tag, x.group]).toLowerCase().includes(q.toLowerCase()));
  const del = async x => { if (!await confirmBox(`Hapus "${x.title || x.name || x.code || x.label}"?`, 'Hapus')) return; try { await api(`/api/admin/${cfg.col}/${x.id}`, { method: 'DELETE' }); toast('Data dihapus'); reload(); } catch (e) { toast(e.message, 'err'); } };
  const duplicate = async x => {
    if (!await confirmBox(`Buat salinan produk "${x.title}"? Stok dan detail produk akan disalin, jumlah terjual dimulai dari nol.`, 'Duplikat', false)) return;
    const body = Object.fromEntries(cfg.fields.map(({ k }) => [k, x[k]]));
    body.title = `${x.title} (Salinan)`.slice(0, 120);
    body.hero = false;
    try { await api(`/api/admin/${cfg.col}`, { method: 'POST', body }); toast('Produk berhasil diduplikat', 'ok'); reload(); }
    catch (e) { toast(e.message, 'err'); }
  };
  const toggleVisibility = async x => {
    try {
      await api(`/api/admin/${cfg.col}/${x.id}`, { method: 'PUT', body: { hidden: !x.hidden } });
      toast(x.hidden ? 'Produk ditampilkan' : 'Produk disembunyikan', 'ok');
      reload();
    } catch (e) { toast(e.message, 'err'); }
  };
  const move = async (x, d) => { await api(`/api/admin/${cfg.col}/${x.id}`, { method: 'PUT', body: { move: d } }); reload(); };
  return <>
    {head(cfg.title, <><input className="input pill" style={{ height: 44, width: 220 }} placeholder="Cari..." value={q} onChange={e => setQ(e.target.value)} /><button className="btn btn-blue btn-sm" onClick={() => setEdit({})}><IPlus /> {cfg.add}</button></>)}
    {cfg.note && <p className="muted" style={{ margin: '-6px 0 14px', fontSize: 14 }}>{cfg.note}</p>}
    <p className="muted" style={{ margin: '-6px 0 14px' }}>{items.length} data tersimpan</p>
    <div className="tbl-wrap"><table className="tbl"><thead><tr>{cfg.cols.map(([h]) => <th key={h}>{h}</th>)}<th /></tr></thead>
      <tbody>{rows.length ? rows.map((x, i) => <tr key={x.id}>{cfg.cols.map(([h, f]) => <td key={h}>{f(x)}</td>)}<td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
        {cfg.order && <><button className="btn btn-soft btn-xs" disabled={!i} onClick={() => move(x, -1)}>Naik</button> <button className="btn btn-soft btn-xs" disabled={i === rows.length - 1} onClick={() => move(x, 1)}>Turun</button> </>}
        {cfg.visibility && <button className="btn btn-soft btn-xs" onClick={() => toggleVisibility(x)}>{x.hidden ? 'Tampilkan' : 'Sembunyikan'}</button>} <button className="btn btn-soft btn-xs" onClick={() => setEdit(x)}><IEdit /> Edit</button> {cfg.duplicate && <button className="btn btn-soft btn-xs" onClick={() => duplicate(x)}>Duplikat</button>} <button className="btn btn-danger btn-xs" onClick={() => del(x)}>Hapus</button></td></tr>) : <tr><td colSpan={cfg.cols.length + 1} className="empty">Belum ada data</td></tr>}</tbody></table></div>
    {edit && <CrudForm cfg={cfg} item={edit.id ? edit : null} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
  </>;
}
