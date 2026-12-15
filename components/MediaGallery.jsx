'use client';
import { useEffect, useRef } from 'react';

export default function MediaGallery({ photos, title = '', className = '', style }) {
  const ref = useRef(null);
  const slides = photos.slice(0, 2);

  useEffect(() => {
    const gallery = ref.current;
    if (!gallery || slides.length < 2) return;
    let index = 0, timer, nearViewport = false;
    const schedule = () => {
      clearTimeout(timer);
      if (!nearViewport || document.hidden) return;
      timer = setTimeout(() => {
        const next = (index + 1) % slides.length;
        gallery.scrollTo({
          left: next * gallery.clientWidth,
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        });
      }, 5000);
    };
    const onScroll = () => {
      index = Math.max(0, Math.min(slides.length - 1, Math.round(gallery.scrollLeft / Math.max(gallery.clientWidth, 1))));
      schedule();
    };
    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver(([entry]) => { nearViewport = entry.isIntersecting; schedule(); }, { threshold: 0.1 })
      : null;
    if (observer) observer.observe(gallery);
    else { nearViewport = true; schedule(); }
    gallery.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', schedule);
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      gallery.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [slides.length]);

  return (
    <div ref={ref} className={`media-gallery ${className}`.trim()} role="group" aria-roledescription="carousel" aria-label={title ? `Foto ${title}` : 'Galeri foto'}>
      {slides.map((src, index) => <img key={src} src={src} alt={title ? `${title} ${index + 1}` : `Foto ${index + 1}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" style={style} />)}
    </div>
  );
}
