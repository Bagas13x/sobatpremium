'use client';
// Header:
//  - Beranda: bar melayang berisi logo, troli, akun, dan tombol menu.
//  - Halaman lain: hanya tombol "Kembali" (kiri) dan tombol menu (kanan).
//  - Menu: panel melayang setengah layar (tanpa blur latar), submenu bertingkat.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import gsap from 'gsap';
import { IArrow, ICart, IChev, IX, IGlobe } from './Icons';
import { useCartCount, useMe, api, confirmBox, toast, refreshMe } from '@/lib/client';

let navDepth = 0; // jumlah perpindahan halaman di dalam situs (untuk tombol Kembali)

export default function Header({ menu = [], label = '', storeName = 'Sobat Premium' }) {
  const n = useCartCount(); const [me] = useMe();
  const [open, setOpen] = useState(false); const [openKid, setOpenKid] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null), [appInstalled, setAppInstalled] = useState(false);
  const panel = useRef(null); const path = usePathname(); const router = useRouter();
  const installToastShown = useRef(false), installedHandler = useRef(null);
  const home = path === '/';

  installedHandler.current = () => {
    setAppInstalled(true); setInstallPrompt(null);
    if (!installToastShown.current) { installToastShown.current = true; toast('Yeay, Aplikasi kamu udah jadi :3', 'ok'); }
  };

  useEffect(() => {
    setAppInstalled(window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
    const beforeInstall = event => { event.preventDefault(); setInstallPrompt(event); };
    const installed = () => installedHandler.current?.();
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', installed);
    return () => { window.removeEventListener('beforeinstallprompt', beforeInstall); window.removeEventListener('appinstalled', installed); };
  }, []);

  useEffect(() => { navDepth++; setOpen(false); document.body.classList.toggle('is-home', home); }, [path, home]);
  useEffect(() => {
    if (!open) { if (!document.querySelector('.modal-wrap')) window.__lenis?.start(); return; }
    window.__lenis?.stop();
    // buka submenu yang sesuai halaman aktif
    const cur = menu.find(m => (m.children || []).some(c => c.link.split('?')[0] === path));
    setOpenKid(cur?.id || null);
    const el = panel.current;
    if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo(el, { rotateX: -70, opacity: 0, y: -12 }, { rotateX: 0, opacity: 1, y: 0, duration: .6, ease: 'power3.out', transformOrigin: '50% 0%' });
      gsap.fromTo(el.querySelectorAll('.mi, .mnav-subs, .mnav-label'), { rotateX: -80, opacity: 0 }, { rotateX: 0, opacity: 1, duration: .5, stagger: .05, delay: .15, ease: 'power3.out', transformOrigin: '50% 0%' });
    }
    const k = e => e.key === 'Escape' && close(); document.addEventListener('keydown', k);
    return () => document.removeEventListener('keydown', k);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => {
    const el = panel.current; if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return setOpen(false);
    gsap.to(el, { rotateX: -60, opacity: 0, y: -10, duration: .3, ease: 'power2.in', transformOrigin: '50% 0%', onComplete: () => setOpen(false) });
  };
  const back = () => { if (navDepth > 1 && window.history.length > 1) router.back(); else router.push('/'); };
  const logout = async () => { close(); if (!await confirmBox('Keluar dari akun ini?', 'Keluar', false)) return; await api('/api/auth/logout', { method: 'POST' }); await refreshMe(); toast('Kamu sudah keluar'); router.push('/'); router.refresh(); };
  const installApp = async () => {
    close();
    if (appInstalled) return toast('Aplikasi sudah terpasang di perangkat ini.', 'ok');
    if (!installPrompt) {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      return toast(ios ? 'Di Safari, tekan Bagikan lalu pilih Tambahkan ke Layar Utama.' : 'Buka menu browser dan pilih Install app atau Tambahkan ke layar utama.', '');
    }
    try {
      const prompt = installPrompt;
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setInstallPrompt(null);
      if (choice.outcome === 'accepted') installedHandler.current?.();
    } catch { toast('Browser belum bisa memasang aplikasi saat ini.', 'err'); }
  };
  const active = l => { const p = (l || '/').split('?')[0]; return p === '/' ? path === '/' : path.startsWith(p); };
  const pills = [['/troli', `Troli (${n})`], ['/status', 'Status Pesanan'], ...(me ? [['/profil', 'Profil saya'], ...(me.role === 'admin' ? [['/admin', 'Dashboard Admin']] : [])] : [['/login', 'Masuk'], ['/daftar', 'Daftar']])];
  const burger = <button className="burger" onClick={() => (open ? close() : setOpen(true))} aria-label={open ? 'Tutup menu' : 'Buka menu'} aria-expanded={open}><span className="lines"><i /><i /><i /></span><span className="hide-port">{open ? 'Tutup' : 'Menu'}</span></button>;

  return (
    <>
      <header className={'topbar' + (home ? '' : ' mini')} id="topbar">
        <div className="wrap">
          {home ? (
            <div className="bar">
              <Link href="/" className="brand" aria-label="Beranda Sobat Premium"><video src="/media/hero-logo.mp4" poster="/pwa-512.png" autoPlay muted loop playsInline preload="metadata" aria-hidden="true" /><span className="hide-port">{storeName}</span></Link>
              <div className="bar-right">
                <Link href="/troli" className="icon-btn" aria-label="Troli"><ICart /><span className={'badge' + (n ? '' : ' hide')} data-cart-badge>{n}</span></Link>
                {me ? (me.role === 'admin'
                  ? <Link href="/admin" className="profile-gate" aria-label="Dashboard Admin" title="Dashboard Admin"><img className="avatar" src={me.avatar || '/pwa-512.png'} alt="" /><span><IArrow /></span></Link>
                  : <Link href="/profil" aria-label="Profil"><img className="avatar" src={me.avatar || '/pwa-512.png'} alt="" /></Link>)
                  : <Link href="/login" className="btn btn-ghost btn-sm">Masuk</Link>}
              </div>
              {burger}
            </div>
          ) : (
            <div className="bar-mini">
              <button className="back-btn" onClick={back} aria-label="Kembali ke halaman sebelumnya">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 18l-6-6 6-6" /></svg><span>Kembali</span>
              </button>
              {burger}
            </div>
          )}
        </div>
      </header>

      {open && (
        <div className="mnav-ov" onMouseDown={e => e.target === e.currentTarget && close()}>
          <nav ref={panel} className="mnav" aria-label="Navigasi utama" data-lenis-prevent>
            <div className="mnav-head">
              <Link href="/" className="mnav-logo" onClick={() => setOpen(false)}><img src="/app-icon-192.jpg" alt="Sobat Premium" /></Link>
              <button className="mnav-x" onClick={close} aria-label="Tutup menu"><IX /></button>
            </div>
            <div className="mnav-label"><IGlobe size={18} /><span>{label || storeName}</span></div>
            <div className="mnav-list">
              {menu.map(m => {
                const kids = (m.children || []).filter(c => c.label); const isOpen = openKid === m.id;
                return (
                  <div key={m.id} className={'mi' + (kids.length ? ' has-kids' : '') + (isOpen ? ' open' : '')}>
                    {kids.length ? <>
                      <button type="button" className={'mrow' + (active(m.link) || kids.some(c => active(c.link)) ? ' on' : '')} aria-expanded={isOpen} onClick={() => setOpenKid(isOpen ? null : m.id)}><span>{m.label}</span><IChev /></button>
                      <div className="msub"><div className="msub-in">{kids.map(c => /^https?:/.test(c.link)
                        ? <a key={c.id} href={c.link} target="_blank" rel="noopener"><i>–</i>{c.label}</a>
                        : <Link key={c.id} href={c.link} className={path === c.link.split('?')[0] ? 'here' : ''} onClick={() => setOpen(false)}><i>–</i>{c.label}</Link>)}</div></div>
                    </> : <Link href={m.link || '/'} className={'mrow' + (active(m.link) ? ' on' : '')} onClick={() => setOpen(false)}><span>{m.label}</span><IChev /></Link>}
                  </div>
                );
              })}
            </div>
            <div className="mnav-subs">
              {pills.map(([h, l]) => <Link key={h} href={h} className="sub" onClick={() => setOpen(false)}>{l}</Link>)}
              <button type="button" className="sub mnav-install" onClick={installApp}><img src="/app-icon-192.jpg" alt="" width="22" height="22" />{appInstalled ? 'Aplikasi terpasang' : 'Unduh Aplikasi'}</button>
              {me && <button type="button" className="sub" onClick={logout}>Keluar</button>}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
