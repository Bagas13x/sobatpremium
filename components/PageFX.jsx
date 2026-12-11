'use client';
// Lenis (smooth scroll) + GSAP ScrollTrigger (judul per kata, parallax) + Motion (kartu masuk & hover).
import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { animate, inView } from 'motion';

export default function PageFX() {
  const path = usePathname(), sp = useSearchParams();
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ duration: 1.1, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    window.__lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    const tick = t => lenis.raf(t * 1000); gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
    let last = 0; lenis.on('scroll', ({ scroll }) => { const tb = document.getElementById('topbar'); if (tb) tb.style.transform = scroll > last && scroll > 160 ? 'translateY(-110%)' : ''; last = scroll; });
    return () => { gsap.ticker.remove(tick); lenis.destroy(); window.__lenis = null; };
  }, []);
  useEffect(() => {
    window.__lenis?.scrollTo(0, { immediate: true }); window.scrollTo(0, 0);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stops = [], ctx = gsap.context(() => {});
    const run = () => {
      const scope = document;
      if (reduced) { document.querySelectorAll('.reveal').forEach(e => e.style.opacity = 1); return; }
      ctx.add(() => {
        document.querySelectorAll('.split:not([data-fx])').forEach(el => {
          el.dataset.fx = 1;
          gsap.fromTo(el.querySelectorAll('.wi'), { yPercent: 115 }, { yPercent: 0, duration: .9, ease: 'power4.out', stagger: .07, scrollTrigger: { trigger: el, start: 'top 92%' } });
        });
        document.querySelectorAll('[data-speed]:not([data-fx])').forEach(el => (el.dataset.fx = 1) && gsap.to(el, { yPercent: -parseFloat(el.dataset.speed) * 40, ease: 'none', scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: true } }));
        document.querySelectorAll('[data-pop]:not([data-fx])').forEach((el, i) => (el.dataset.fx = 1) && gsap.fromTo(el, { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: .8, delay: .15 + i * .08, ease: 'power3.out' }));
      });
      scope.querySelectorAll('.reveal:not([data-shown])').forEach(el => {
        const idx = [...el.parentElement.children].indexOf(el) % 6;
        stops.push(inView(el, () => { el.dataset.shown = 1; animate(el, { opacity: [0, 1], transform: ['translateY(36px)', 'translateY(0px)'] }, { duration: .8, delay: idx * .07, ease: [.22, 1, .36, 1] }); }, { amount: .12 }));
      });
      // pengaman: elemen di layar tetap tampil walau observer belum jalan
      setTimeout(() => document.querySelectorAll('.reveal:not([data-shown])').forEach(el => { if (el.getBoundingClientRect().top < innerHeight) { el.style.opacity = 1; el.dataset.shown = 1; } }), 1600);
      ScrollTrigger.refresh();
    };
    const t = setTimeout(run, 60);
    // kartu baru yang dirender belakangan (filter, data client) ikut dianimasikan
    const mo = new MutationObserver(() => { clearTimeout(mo.t); mo.t = setTimeout(run, 80); });
    mo.observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
    return () => { clearTimeout(t); mo.disconnect(); stops.forEach(s => s?.()); ctx.revert(); ScrollTrigger.getAll().forEach(s => s.kill()); document.querySelectorAll('[data-fx]').forEach(e => delete e.dataset.fx); };
  }, [path, sp]);
  useEffect(() => {
    // efek hover halus pada kartu (delegasi)
    const over = e => { const c = e.target.closest?.('.card,.icard,.pcard3,[data-hover]'); if (!c || c.contains(e.relatedTarget)) return; if (e.pointerType === 'mouse') animate(c, { transform: 'translateY(-6px)' }, { duration: .4, ease: [.22, 1, .36, 1] }); };
    const out = e => { const c = e.target.closest?.('.card,.icard,.pcard3,[data-hover]'); if (!c || c.contains(e.relatedTarget)) return; animate(c, { transform: 'translateY(0px)' }, { duration: .45, ease: [.22, 1, .36, 1] }); };
    document.addEventListener('pointerover', over); document.addEventListener('pointerout', out);
    return () => { document.removeEventListener('pointerover', over); document.removeEventListener('pointerout', out); };
  }, []);
  return null;
}
