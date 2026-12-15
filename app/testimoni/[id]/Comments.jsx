'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, toast, confirmBox, uploadFile } from '@/lib/client';
import { fmtDT } from '@/lib/format';
import { BadgeMarks } from '@/components/BadgeUI';
import { IX } from '@/components/Icons';

export default function Comments({ tid, list, me, authorName }) {
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [pinBusy, setPinBusy] = useState('');
  const router = useRouter();
  const byId = new Map(list.map(comment => [comment.id, comment]));
  const childrenByParent = new Map();
  list.forEach(comment => {
    const parentId = comment.parentId && byId.has(comment.parentId) ? comment.parentId : '';
    const children = childrenByParent.get(parentId) || [];
    children.push(comment); childrenByParent.set(parentId, children);
  });
  const addPhotos = async event => {
    const files = Array.from(event.currentTarget.files || []).slice(0, 2 - photos.length);
    event.currentTarget.value = '';
    if (!files.length) return;
    setPhotoBusy(true);
    try {
      for (const file of files) {
        if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new Error('Gunakan foto JPG, PNG, WebP, atau GIF.');
        const uploaded = await uploadFile(file, 640, 100 * 1024);
        if (uploaded?.type === 'image') setPhotos(current => current.length < 2 ? [...current, uploaded.src] : current);
      }
    } catch (error) {
      toast(error.message, 'err');
    } finally {
      setPhotoBusy(false);
    }
  };
  const send = async (e, parentId) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await api(`/api/testimonials/${tid}/comments`, { method: 'POST', body: { text, parentId, photos } });
      setText(''); setPhotos([]); setReplyTo(null); router.refresh();
    } catch (error) {
      toast(error.message, 'err');
    } finally {
      setBusy(false);
    }
  };
  const del = async cid => { if (!await confirmBox('Hapus komentar ini?', 'Hapus')) return; try { await api(`/api/testimonials/${tid}/comments?cid=${encodeURIComponent(cid)}`, { method: 'DELETE' }); router.refresh(); } catch (e) { toast(e.message, 'err'); } };
  const togglePin = async comment => {
    setPinBusy(comment.id);
    try { await api(`/api/testimonials/${tid}/comments`, { method: 'PUT', body: { commentId: comment.id, pinned: !comment.pinned } }); toast(comment.pinned ? 'Sematan dibatalkan' : 'Komentar disematkan', 'ok'); router.refresh(); }
    catch (e) { toast(e.message, 'err'); }
    finally { setPinBusy(''); }
  };
  const composer = (parentId, targetName) => <form key={parentId || 'author'} onSubmit={e => send(e, parentId)} className="comment-reply-form">
    <label className="muted" htmlFor="comment-reply-text">Membalas {targetName}</label>
    <textarea id="comment-reply-text" className="textarea" style={{ minHeight: 52, borderRadius: 16 }} maxLength={400} placeholder="Tulis balasan..." value={text} onChange={e => setText(e.target.value)} required />
    <div className="comment-photo-picker">
      {photos.map((src, index) => <div className="comment-photo-thumb" key={src}><img src={src} alt={`Foto komentar ${index + 1}`} /><button type="button" onClick={() => setPhotos(current => current.filter(photo => photo !== src))} aria-label="Hapus foto"><IX size={12} /></button></div>)}
      {photos.length < 2 && <label className="btn btn-soft btn-xs">{photoBusy ? 'Mengunggah...' : '+ Foto'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="sr" disabled={busy || photoBusy} onChange={addPhotos} /></label>}
      <span className="muted" style={{ fontSize: 12 }}>Maks. 2 foto, 100 KB per foto.</span>
    </div>
    <div className="comment-reply-actions">
      <button type="button" className="btn btn-soft btn-xs" disabled={busy || photoBusy} onClick={() => { setReplyTo(null); setText(''); setPhotos([]); }}>Batal</button>
      <button className="btn btn-blue btn-xs" disabled={busy || photoBusy}>{busy ? 'Mengirim...' : 'Kirim balasan'}</button>
    </div>
  </form>;
  const renderComment = (comment, depth = 0) => <div className="cmt-thread" key={comment.id} style={{ marginInlineStart: Math.min(depth * 18, 72) }}>
    <div className="cmt" style={comment.pinned ? { border: '1px solid var(--blue)', background: 'var(--blue-l)' } : undefined}>
      <img src={comment.avatar || '/pwa-512.png'} alt="" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="cmt-author"><span className="cmt-identity"><BadgeMarks badges={comment.badges || []} compact /><span className="cmt-identity-name"><b>{comment.name}</b>{comment.admin && <svg className="verified-check" viewBox="0 0 20 20" role="img" aria-label="Admin terverifikasi"><circle cx="10" cy="10" r="9" /><path d="m5.5 10.2 3 3 6-6.4" /></svg>}</span></span>{comment.pinned && <span className="chip blue" style={{ height: 22, fontSize: 11 }}>Disematkan</span>} <span className="muted" style={{ fontSize: 12 }}>{fmtDT(comment.at)}</span></div>
        <p>{comment.text}</p>
        {Array.isArray(comment.photos) && comment.photos.length > 0 && <div className="cmt-photos">{comment.photos.slice(0, 2).map((src, index) => <img key={src} src={src} alt={`Foto komentar ${index + 1}`} loading="lazy" decoding="async" />)}</div>}
        <div className="comment-reply-actions"><button type="button" className="comment-reply-button" disabled={photoBusy} onClick={() => { setReplyTo(comment.id); setText(''); setPhotos([]); }}>Balas</button>{me?.admin && <button type="button" className="comment-reply-button" disabled={pinBusy === comment.id} onClick={() => togglePin(comment)}>{pinBusy === comment.id ? '...' : comment.pinned ? 'Batal semat' : 'Sematkan'}</button>}{me && (me.id === comment.userId || me.admin) && <button type="button" className="comment-reply-button danger" onClick={() => del(comment.id)}>Hapus</button>}</div>
      </div>
    </div>
    {replyTo === comment.id && me && composer(comment.id, comment.name)}
    {(childrenByParent.get(comment.id) || []).map(child => renderComment(child, depth + 1))}
  </div>;
  return (
    <div className="panel" style={{ marginTop: 18 }}><h3 className="h3">Komentar ({list.length})</h3>
      <div style={{ marginTop: 10 }}>{(childrenByParent.get('') || []).length ? (childrenByParent.get('') || []).map(comment => renderComment(comment)) : <p className="muted" style={{ padding: '10px 0' }}>Belum ada komentar.</p>}</div>
      {replyTo === 'author' && me && composer('', `testimoni dari ${authorName}`)}
      {replyTo !== 'author' && (me ? <button type="button" className="btn btn-blue btn-sm" style={{ marginTop: 12 }} disabled={photoBusy} onClick={() => { setReplyTo('author'); setText(''); setPhotos([]); }}>Balas testimoni dari {authorName}</button>
        : <Link href={`/login?next=/testimoni/${tid}`} className="btn btn-blue btn-sm" style={{ marginTop: 12 }}>Masuk untuk membalas</Link>)}
    </div>
  );
}
