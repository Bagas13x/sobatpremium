'use client';
import Link from 'next/link';
import Script from 'next/script';
import { useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Starburst } from './Icons';
import { api, toast, refreshMe } from '@/lib/client';
const safeNext = n => (typeof n === 'string' && /^\/[a-z]/i.test(n) && !/^\/(login|daftar)(?:\/|\?|$)/.test(n) && (!/^\/profil(?:\/|\?|$)/.test(n) || /^\/profil\/pencapaian(?:[/?#]|$)/.test(n)) && !n.startsWith('//')) ? n : '';
function Pw({ id, label, auto, value, onChange }) {
  const [show, setShow] = useState(false);
  return <div className="field"><label htmlFor={id}>{label}</label><div style={{ position: 'relative' }}><input className="input" id={id} type={show ? 'text' : 'password'} required autoComplete={auto} autoCapitalize="off" autoCorrect="off" spellCheck={false} minLength={auto === 'new-password' ? 6 : 1} style={{ paddingRight: 90 }} value={value} onChange={e => onChange(e.target.value)} /><button type="button" className="btn btn-soft btn-xs" style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)' }} onClick={() => setShow(!show)}>{show ? 'Tutup' : 'Lihat'}</button></div></div>;
}
export default function AuthForm({ mode }) {
  const reg = mode === 'register'; const router = useRouter(); const sp = useSearchParams(); const googleButton = useRef(null);
  const [f, setF] = useState({ username: '', email: '', phone: '', password: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = k => v => setF(x => ({ ...x, [k]: typeof v === 'string' ? v : v.target.value }));
  const destination = user => {
    const next = safeNext(sp.get('next')) || (user.role === 'admin' ? '/admin' : '/');
    return user.role !== 'admin' && !user.phone ? `/profil?next=${encodeURIComponent(next)}` : next;
  };
  const googleReady = () => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId || !googleButton.current || !window.google?.accounts?.id) return;
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async response => {
        setErr(''); setBusy(true);
        try {
          const { user } = await api('/api/auth/google', { method: 'POST', body: { credential: response.credential } });
          await refreshMe(); toast('Berhasil masuk, halo ' + user.username, 'ok');
          router.replace(destination(user)); router.refresh();
        } catch (er) { setErr(er.message); setBusy(false); }
      }
    });
    googleButton.current.innerHTML = '';
    window.google.accounts.id.renderButton(googleButton.current, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', width: 320 });
  };
  const submit = async e => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const { user } = await api(reg ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: f });
      await refreshMe(); toast(reg ? 'Akun berhasil dibuat' : 'Berhasil masuk, halo ' + user.username, 'ok');
      router.replace(destination(user)); router.refresh();
    } catch (er) { setErr(er.message); setBusy(false); }
  };
  return (
    <div className="wrap auth">
      <div className="auth-art reveal"><div className="star" style={{ width: 90, height: 90, right: 24, top: 24 }}><Starburst /></div>
        <img src="/pwa-512.png" alt="" style={{ width: 120, borderRadius: 30, background: 'var(--teal)' }} />
        <div><h2 className="display" style={{ fontSize: 'clamp(40px,5vw,64px)' }}>{reg ? 'Gabung jadi Sobat' : 'Masuk ke akunmu'}</h2><p style={{ opacity: .88, marginTop: 10, maxWidth: 360 }}>{reg ? 'Satu akun buat semua aplikasi premium kamu.' : 'Cek pesanan, simpan troli, dan berbagi cerita.'}</p></div></div>
      <form className="panel form-stack reveal" onSubmit={submit} noValidate={!reg}>
        <h1 className="h2">{reg ? 'Daftar' : 'Masuk'}</h1>
        {reg && <div className="field"><label htmlFor="ru">Username</label><input className="input" id="ru" required maxLength={40} value={f.username} onChange={set('username')} /></div>}
        <div className="field"><label htmlFor="le">Email</label><input className="input" id="le" type="email" required autoComplete={reg ? 'email' : 'username'} autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="email" placeholder="nama@gmail.com" value={f.email} onChange={set('email')} /></div>
        {reg && <div className="field"><label htmlFor="rh">Nomor WhatsApp <span className="req">*</span> <span className="warn-red">Pastikan nomor kamu aktif untuk info pesanan.</span></label><input className="input" id="rh" inputMode="tel" required placeholder="08xxxxxxxxxx" pattern="0[0-9]{9,13}" value={f.phone} onChange={set('phone')} /></div>}
        <Pw id="lp" label={reg ? 'Password (min. 6 karakter)' : 'Password'} auto={reg ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} />
        {err && <div role="alert" style={{ background: '#FDE8E3', borderRadius: 14, padding: '12px 14px' }}><p className="warn-red">{err}</p></div>}
        <button className="btn btn-blue btn-xl btn-block" type="submit" disabled={busy}>{busy ? 'Memproses...' : reg ? 'Buat akun' : 'Masuk'}</button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ flex: 1, height: 1, background: 'var(--line)' }} /><span className="muted" style={{ fontSize: 13 }}>atau</span><span style={{ flex: 1, height: 1, background: 'var(--line)' }} /></div>
        <div ref={googleButton} style={{ display: 'flex', justifyContent: 'center', minHeight: 44 }} />
        {!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && <p className="muted" style={{ textAlign: 'center', fontSize: 13 }}>Masuk dengan Google belum tersedia saat ini.</p>}
        <p className="muted" style={{ textAlign: 'center' }}>{reg ? <>Sudah punya akun? <Link href="/login" className="link-blue">Masuk</Link></> : <>Belum punya akun? <Link href="/daftar" className="link-blue">Daftar gratis</Link></>}</p>
        <Script src="https://accounts.google.com/gsi/client" onLoad={googleReady} strategy="afterInteractive" />
      </form>
    </div>
  );
}
