'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { IArrow, IEdit, IX } from '@/components/Icons';
import { BadgeMarks } from '@/components/BadgeUI';
import { api, toast, confirmBox, refreshMe, waLink, uploadFile } from '@/lib/client';
import { allProfileAvatars, PROFILE_AVATARS } from '@/lib/profile-avatars';
export default function ProfileClient({ user, badges = [], wa, children, returnTo = '', avatarCatalog = [], adminTestimonials = [] }) {
  const router = useRouter();
  const [f, setF] = useState({ username: user.username, email: user.email, phone: user.phone || '' });
  const [avatar, setAvatar] = useState(user.avatar || PROFILE_AVATARS[0]);
  const [avatarBusy, setAvatarBusy] = useState(false), [avatarPicker, setAvatarPicker] = useState(false), [avatarClosing, setAvatarClosing] = useState(false);
  const [pw, setPw] = useState({ oldPassword: '', newPassword: '' });
  const [pinBusy, setPinBusy] = useState('');
  const avatars = allProfileAvatars(avatarCatalog);
  useEffect(() => {
    if (!avatarPicker) return;
    const onKey = e => { if (e.key === 'Escape' && !avatarBusy && !avatarClosing) setAvatarClosing(true); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [avatarPicker, avatarBusy, avatarClosing]);
  useEffect(() => {
    if (!avatarClosing) return;
    const timer = setTimeout(() => { setAvatarPicker(false); setAvatarClosing(false); }, 300);
    return () => clearTimeout(timer);
  }, [avatarClosing]);
  const save = async e => { e.preventDefault(); if (returnTo && !f.phone.trim()) return toast('Isi nomor WhatsApp untuk melanjutkan.', 'err'); try { await api('/api/profile', { method: 'PUT', body: f }); await refreshMe(); toast('Profilmu berhasil diperbarui', 'ok'); if (returnTo) { router.replace(returnTo); router.refresh(); } else router.refresh(); } catch (er) { toast(er.message, 'err'); } };
  const changePw = async e => { e.preventDefault(); try { await api('/api/profile', { method: 'PUT', body: pw }); setPw({ oldPassword: '', newPassword: '' }); toast('Password berhasil diganti', 'ok'); } catch (er) { toast(er.message, 'err'); } };
  const saveAvatar = async src => { if (avatarBusy) return; setAvatarBusy(true); try { await api('/api/profile', { method: 'PUT', body: { avatar: src } }); setAvatar(src); setAvatarClosing(true); await refreshMe(); router.refresh(); toast('Cakepp, sudah aku ubah', 'ok'); } catch (er) { toast(er.message, 'err'); } finally { setAvatarBusy(false); } };
  const uploadAvatar = async e => {
    const file = e.currentTarget.files?.[0]; e.currentTarget.value = '';
    if (!file || avatarBusy) return;
    if (!file.type.startsWith('image/')) return toast('Pilih file foto.', 'err');
    setAvatarBusy(true);
    try {
      const media = await uploadFile(file, 800);
      if (media?.type !== 'image') throw new Error('Pilih file foto.');
      await api('/api/profile', { method: 'PUT', body: { avatar: media.src } });
      setAvatar(media.src); setAvatarClosing(true); await refreshMe(); router.refresh(); toast('Foto profil diperbarui', 'ok');
    } catch (er) { toast(er.message, 'err'); }
    finally { setAvatarBusy(false); }
  };
  const logout = async () => { if (!await confirmBox('Yakin mau keluar dari akun?', 'Keluar', false)) return; await api('/api/auth/logout', { method: 'POST' }); await refreshMe(); toast('Sampai jumpa lagi'); router.push('/'); router.refresh(); };
  const togglePin = async (testimonialId, commentId, pinned) => {
    setPinBusy(commentId);
    try {
      await api(`/api/testimonials/${testimonialId}/comments`, { method: 'PUT', body: { commentId, pinned: !pinned } });
      toast(pinned ? 'Sematan komentar dibatalkan' : 'Komentar disematkan', 'ok');
      router.refresh();
    } catch (er) { toast(er.message, 'err'); }
    finally { setPinBusy(''); }
  };
  const set = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  return (
    <div className="narrow">
      <div className="page-bar"><h1 style={{ fontFamily: 'var(--f-body)', fontWeight: 800, fontSize: 'clamp(34px,4vw,46px)' }}>Profil</h1><div style={{ display: 'flex', gap: 8 }}><Link href="/profil/pencapaian" className="btn btn-soft">Pencapaian</Link><Link href="/" className="btn btn-blue">Ke beranda</Link></div></div>
      <div className="panel" style={{ boxShadow: 'var(--shadow)', border: 0 }}>
        <div className="prof-photo">
          <div className="profile-avatar-wrap"><div className="pic"><img src={avatar} alt="Foto profil pilihan" /></div><button type="button" className="avatar-edit" onClick={() => setAvatarPicker(true)} aria-label="Pilih foto profil" title="Pilih foto profil"><IEdit size={17} /></button></div>
          {user.role === 'admin' && <Link href="/admin" className="circle-go" aria-label="Buka Dashboard Admin" title="Buka Dashboard Admin"><IArrow /></Link>}
        </div>
        {badges.length > 0 && <div className="prof-badge-showcase"><b>Badge terbuka</b><BadgeMarks badges={badges} compact /></div>}
        <form onSubmit={save} className="form-stack" style={{ marginTop: 22 }}>
          <div className="field"><label htmlFor="pu" style={{ fontSize: 18, fontWeight: 500 }}>Username</label><input className="input" id="pu" value={f.username} onChange={set('username')} required maxLength={40} /></div>
          <div className="field"><label htmlFor="pe" style={{ fontSize: 18, fontWeight: 500 }}>Email</label><input className="input" id="pe" type="email" value={f.email} onChange={set('email')} required autoCapitalize="off" /></div>
          <div className="field"><label htmlFor="ph" style={{ fontSize: 18, fontWeight: 500 }}>Nomor WhatsApp {returnTo && <span className="req">*</span>} <span className="warn-red">Pastikan nomor kamu aktif untuk info pesanan.</span></label><input className="input" id="ph" inputMode="tel" placeholder="08xxxxxxxxxx" pattern="0[0-9]{9,13}" value={f.phone} onChange={set('phone')} required={!!returnTo} /></div>
          <button className="btn btn-blue btn-xl btn-block">Perbarui</button>
        </form>
        <details style={{ marginTop: 18 }}><summary style={{ cursor: 'pointer', fontWeight: 600 }}>Ganti password</summary>
          <form onSubmit={changePw} className="form-stack" style={{ marginTop: 12 }}>
            <input className="input" type="password" placeholder="Password lama" autoComplete="current-password" value={pw.oldPassword} onChange={e => setPw(x => ({ ...x, oldPassword: e.target.value }))} required />
            <input className="input" type="password" placeholder="Password baru (min. 6)" autoComplete="new-password" minLength={6} value={pw.newPassword} onChange={e => setPw(x => ({ ...x, newPassword: e.target.value }))} required />
            <button className="btn btn-ghost">Simpan password baru</button>
          </form></details>
        <p className="muted" style={{ fontSize: 15, marginTop: 14 }}>Butuh bantuan masuk? Hubungi <a href={waLink(wa, `Halo admin, saya ${user.username} (${user.email}) lupa password akun Sobat Premium.`)} target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>admin lewat WhatsApp</a>.</p>
      </div>
      <div style={{ marginTop: 18 }}>{children}</div>
      {user.role === 'admin' && <div className="panel" style={{ marginTop: 18 }}>
        <h3 className="h3" style={{ marginBottom: 12 }}>Sematkan komentar testimoni</h3>
        {adminTestimonials.length ? <div className="form-stack">{adminTestimonials.map(testimonial => <div key={testimonial.id} style={{ border: '1px solid var(--line)', borderRadius: 16, padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', marginBottom: 8 }}><b>{testimonial.name}</b><Link className="link-blue" href={`/testimoni/${testimonial.id}`} target="_blank">Buka testimoni</Link></div>
          <div className="form-stack" style={{ gap: 8 }}>{testimonial.comments.map(comment => <div key={comment.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', background: comment.pinned ? 'var(--blue-l)' : '#fff', borderRadius: 12, padding: '9px 10px' }}>
            <div style={{ minWidth: 0 }}><b style={{ fontSize: 13 }}>{comment.name}</b><p style={{ fontSize: 14, marginTop: 3 }}>{comment.text}</p></div>
            <button type="button" className={'btn btn-xs ' + (comment.pinned ? 'btn-soft' : 'btn-blue')} disabled={pinBusy === comment.id} onClick={() => togglePin(testimonial.id, comment.id, comment.pinned)}>{pinBusy === comment.id ? '...' : comment.pinned ? 'Batal semat' : 'Sematkan'}</button>
          </div>)}</div>
        </div>)}</div> : <p className="muted">Belum ada komentar testimoni untuk disematkan.</p>}
      </div>}
      <button className="btn btn-ghost btn-xl btn-block" style={{ margin: '14px 0 40px' }} onClick={logout}>Keluar</button>
      {avatarPicker && <div className={'modal-wrap avatar-picker-wrap' + (avatarClosing ? ' closing' : '')} onMouseDown={e => e.target === e.currentTarget && !avatarBusy && !avatarClosing && setAvatarClosing(true)}><section className="modal avatar-picker" role="dialog" aria-modal="true" aria-labelledby="avatar-picker-title" data-lenis-prevent><div className="modal-head"><h3 id="avatar-picker-title">Pilih foto profil</h3><button type="button" className="modal-x" onClick={() => !avatarBusy && !avatarClosing && setAvatarClosing(true)} aria-label="Tutup"><IX /></button></div><div className="modal-body"><div className="avatar-options avatar-picker-options">{avatars.map((src, i) => <button key={src} type="button" className={'avatar-option' + (avatar === src ? ' selected' : '')} onClick={() => saveAvatar(src)} disabled={avatarBusy || avatar === src} aria-label={`Pilih foto profil ${i + 1}`} aria-pressed={avatar === src}><img src={src} alt="" /></button>)}</div>{user.role === 'admin' && <label className={'btn btn-soft btn-sm profile-avatar-upload' + (avatarBusy ? ' disabled' : '')}><IEdit size={16} /> Unggah foto<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={avatarBusy || avatarClosing} onChange={uploadAvatar} /></label>}</div></section></div>}
    </div>
  );
}
