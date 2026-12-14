'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, toast } from '@/lib/client';

const GLYPHS = {
  flame: <path d="M12 2.8c1 3.2-.3 4.7-2 6.4-1.3 1.3-2.7 2.6-2.7 5.2a4.7 4.7 0 0 0 9.4 0c0-1.8-.8-3.1-2-4.4.1 2.1-.7 3-1.5 3.5.2-3.7-1.4-7.4-4.1-10.7-.1 2.4-.7 4.1-2.2 5.8C5.4 10.4 4 12.2 4 15a8 8 0 0 0 16 0c0-4.5-3-8.3-8-12.2Z" />,
  crown: <><path d="m3.5 8 5.1 4 3.4-7 3.4 7 5.1-4-1.8 11H5.3L3.5 8Z" /><path d="M6 22h12" /></>,
  chat: <><path d="M4 5.5h16v11H9l-5 3v-14Z" /><path d="M8 10h8M8 13.5h5" /></>,
  medal: <><circle cx="12" cy="10" r="6.5" /><path d="m8 15-1 7 5-2.5 5 2.5-1-7M9.5 10l1.6 1.6 3.5-3.5" /></>,
  star: <path d="m12 2.5 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9L12 2.5Z" />
};

const valueLabel = badge => badge.unit === 'rupiah'
  ? `Rp${badge.progress.toLocaleString('id-ID')}`
  : `${badge.progress} ${badge.unit}`;
const targetLabel = badge => badge.unit === 'rupiah'
  ? `Rp${badge.threshold.toLocaleString('id-ID')}`
  : `${badge.threshold} ${badge.unit}`;

export function BadgeMark({ badge, locked = false, compact = false, href, tabIndex, fullTooltip = false, iconOnly = false, ariaHidden = false }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const wrap = useRef(null), trigger = useRef(null), tooltip = useRef(null);
  const tooltipId = useId();
  const earned = badge.earned && !locked;
  const label = badge.label || badge.name.slice(0, 14).toUpperCase();
  const motion = GLYPHS[badge.icon] ? badge.icon : 'star';
  const description = String(badge.description || badge.name).replace(/\s+/g, ' ').trim();
  const shortDescription = description.length > 88 ? `${description.slice(0, 85).trimEnd()}...` : description;
  useEffect(() => {
    if (!open) { setPosition(null); return; }
    const place = () => {
      const anchor = trigger.current?.getBoundingClientRect(), bubble = tooltip.current?.getBoundingClientRect();
      if (!anchor || !bubble) return;
      const edge = 10, gap = 8;
      const maxLeft = Math.max(edge, window.innerWidth - bubble.width - edge);
      const left = Math.max(edge, Math.min(maxLeft, anchor.left + (anchor.width - bubble.width) / 2));
      const maxTop = Math.max(edge, window.innerHeight - bubble.height - edge);
      const above = anchor.top - bubble.height - gap;
      const top = above >= edge ? above : Math.min(maxTop, anchor.bottom + gap);
      setPosition({ left, top });
    };
    const frame = requestAnimationFrame(place);
    const closeOutside = event => { if (!wrap.current?.contains(event.target)) setOpen(false); };
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('pointerdown', closeOutside, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('pointerdown', closeOutside, true);
    };
  }, [open]);
  const tooltipNode = open && typeof document !== 'undefined' ? createPortal(
    <span ref={tooltip} className="honor-badge-tooltip" id={tooltipId} role="tooltip" aria-hidden={!position} style={{ left: position?.left ?? 0, top: position?.top ?? 0, visibility: position ? 'visible' : 'hidden' }}>{fullTooltip ? description : shortDescription}</span>,
    document.body
  ) : null;
  const content = badge.media?.src ? <img className="honor-badge-photo honor-badge-visual" src={badge.media.src} alt="" /> : <svg className="honor-badge-visual" viewBox="0 0 28 28" aria-hidden="true"><circle className="badge-disc" cx="14" cy="14" r="12" /><path className="badge-glyph" d="M14 4.5c5.25 0 9.5 4.25 9.5 9.5s-4.25 9.5-9.5 9.5S4.5 19.25 4.5 14 8.75 4.5 14 4.5Z" />{GLYPHS[badge.icon] || GLYPHS.star}</svg>;
  const labelNode = <span className="honor-badge-label" aria-hidden="true"><span className="honor-badge-label-track"><span>{label}</span><span>{label}</span></span></span>;
  const triggerProps = { ref: trigger, tabIndex, className: `honor-badge${earned ? ' earned' : ' locked'}${compact ? ' compact' : ''}${iconOnly ? ' icon-only' : ''}`, 'data-motion': motion, 'aria-label': `${badge.name}. ${earned ? 'Terbuka' : 'Terkunci'}. ${badge.description}`, 'aria-expanded': open, 'aria-describedby': open ? tooltipId : undefined, onKeyDown: event => { if (event.key === 'Escape') setOpen(false); } };
  return <span ref={wrap} className="honor-badge-wrap" data-open={open} aria-hidden={ariaHidden || undefined} style={{ '--badge-color': badge.color, '--badge-label-width': `${Math.min(112, Math.max(32, label.length * 6))}px` }} onMouseEnter={() => setOpen(true)} onMouseLeave={() => { if (!wrap.current?.contains(document.activeElement)) setOpen(false); }} onFocusCapture={() => setOpen(true)} onBlurCapture={event => { if (!event.currentTarget.matches(':hover')) setOpen(false); }}>
    {href ? <Link {...triggerProps} href={href}>{content}{!iconOnly && labelNode}</Link> : <button {...triggerProps} type="button" onClick={() => setOpen(true)}>{content}{!iconOnly && labelNode}</button>}
    {tooltipNode}
  </span>;
}

export function BadgeMarks({ badges = [], compact = false }) {
  const earned = badges.filter(badge => badge.earned && badge.selected !== false);
  if (!earned.length) return null;
  return <span className="honor-badge-row">{earned.map(badge => <BadgeMark key={badge.id} badge={badge} compact={compact} />)}</span>;
}

export function BadgeProgressPanel({ badges = [] }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  useEffect(() => { const timer = setInterval(() => router.refresh(), 20_000); return () => clearInterval(timer); }, [router]);
  const unlocked = badges.filter(badge => badge.earned).length;
  const selected = badges.filter(badge => badge.earned && badge.selected).length;
  const toggleShowcase = async badge => {
    if (!badge.earned || saving) return;
    const current = badges.filter(item => item.earned && item.selected).map(item => item.id);
    const next = current.includes(badge.id) ? current.filter(id => id !== badge.id) : [...current, badge.id];
    if (next.length > 5) return toast('Maksimal 5 badge bisa ditampilkan.', 'err');
    setSaving(true);
    try { await api('/api/profile', { method: 'PUT', body: { badgeShowcase: next } }); toast('Badge profil diperbarui.', 'ok'); router.refresh(); }
    catch (error) { toast(error.message, 'err'); }
    finally { setSaving(false); }
  };
  return <section className="panel badge-progress-panel" aria-labelledby="badge-progress-title">
    <div className="badge-progress-heading"><div><h2 className="h3" id="badge-progress-title">Pencapaian</h2><p className="muted">Pilih maksimal lima badge untuk ditampilkan di komentar.</p></div><b className="badge-count">{selected}/5 tampil · {unlocked}/{badges.length} terbuka</b></div>
    <div className="badge-progress-grid">{badges.map(badge => {
      const progress = Math.min(badge.progress, badge.threshold), percent = Math.min(100, Math.round(progress / badge.threshold * 100));
      return <article className="badge-progress-item" key={badge.id} id={`badge-${badge.id}`} data-earned={badge.earned} style={{ '--badge-color': badge.color }}>
        <BadgeMark badge={badge} />
        <div className="badge-progress-copy"><div className="badge-progress-title"><b>{badge.name}</b><span>{badge.earned ? (badge.manuallyAwarded && badge.progress < badge.threshold ? 'Khusus' : 'Terbuka') : 'Terkunci'}</span></div>
          <p>{badge.description}</p>
          <div className="badge-meter" role="progressbar" aria-label={`Progress ${badge.name}`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={badge.threshold}><span style={{ width: `${percent}%` }} /></div>
          <small>{valueLabel(badge)} / {targetLabel(badge)}</small>
          {badge.earned && <button type="button" className={`badge-showcase-toggle${badge.selected ? ' selected' : ''}`} disabled={saving} onClick={() => toggleShowcase(badge)}>{badge.selected ? 'Tampilkan di komentar ✓' : 'Tampilkan di komentar +'}</button>}
          {badge.metric === 'manual' && !badge.earned && <BadgeTaskForm badge={badge} />}
        </div>
      </article>;
    })}</div>
  </section>;
}

function BadgeTaskForm({ badge }) {
  const router = useRouter();
  const [proof, setProof] = useState(''), [busy, setBusy] = useState(false);
  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    try {
      await api('/api/badges/claims', { method: 'POST', body: { badgeId: badge.id, proof } });
      setProof(''); toast('Tugas dikirim untuk diperiksa admin.', 'ok'); router.refresh();
    } catch (error) { toast(error.message, 'err'); }
    finally { setBusy(false); }
  };
  return <form className="badge-task-form" onSubmit={submit}>
    <p>{badge.taskDescription}</p>
    {badge.claimStatus === 'pending' ? <small>Pengajuanmu sedang diperiksa admin.</small> : <>
      {badge.claimStatus === 'rejected' && <small>Pengajuan sebelumnya ditolak. Periksa tugas lalu kirim bukti baru.</small>}
      <input className="input" type="url" inputMode="url" placeholder="https://tautan-postingan-publik" value={proof} onChange={event => setProof(event.target.value)} required />
      <button className="btn btn-soft btn-xs" disabled={busy}>{busy ? 'Mengirim...' : 'Kirim bukti tugas'}</button>
    </>}
  </form>;
}