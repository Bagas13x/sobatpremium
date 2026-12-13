'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, toast, confirmBox } from '@/lib/client';
import { fmtDT } from '@/lib/format';
export default function Comments({ tid, list, me }) {
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const router = useRouter();
  const send = async e => { e.preventDefault(); if (!text.trim()) return; setBusy(true); try { await api(`/api/testimonials/${tid}/comments`, { method: 'POST', body: { text } }); setText(''); router.refresh(); } catch (er) { toast(er.message, 'err'); } setBusy(false); };
  const del = async cid => { if (!await confirmBox('Hapus komentar ini?', 'Hapus')) return; try { await api(`/api/testimonials/${tid}/comments?cid=${cid}`, { method: 'DELETE' }); router.refresh(); } catch (e) { toast(e.message, 'err'); } };
  return (
    <div className="panel" style={{ marginTop: 18 }}><h3 className="h3">Komentar ({list.length})</h3>
      <div style={{ marginTop: 10 }}>{list.length ? list.map(c => <div className="cmt" key={c.id}><img src={c.avatar || '/media/logo.webp'} alt="" /><div style={{ flex: 1 }}><div className="cmt-author"><b>{c.name}</b>{c.admin && <svg className="verified-check" viewBox="0 0 20 20" role="img" aria-label="Admin terverifikasi"><circle cx="10" cy="10" r="9" /><path d="m5.5 10.2 3 3 6-6.4" /></svg>} <span className="muted" style={{ fontSize: 12 }}>{fmtDT(c.at)}</span></div><p>{c.text}</p></div>{me && (me.id === c.userId || me.admin) && <button className="btn btn-danger btn-xs" onClick={() => del(c.id)}>Hapus</button>}</div>) : <p className="muted" style={{ padding: '10px 0' }}>Belum ada komentar.</p>}</div>
      {me ? <form onSubmit={send} style={{ display: 'flex', gap: 10, marginTop: 12, alignItems: 'flex-end' }}><textarea className="textarea" style={{ minHeight: 52, borderRadius: 18 }} maxLength={400} placeholder="Tulis komentar..." value={text} onChange={e => setText(e.target.value)} required /><button className="btn btn-blue" disabled={busy}>Kirim</button></form>
        : <Link href={`/login?next=/testimoni/${tid}`} className="btn btn-blue" style={{ marginTop: 12 }}>Masuk untuk berkomentar</Link>}
    </div>
  );
}
