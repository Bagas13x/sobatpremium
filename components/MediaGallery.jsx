'use client';
import { useEffect, useRef, useState } from 'react';

export default function MediaGallery({ photos, title = '', className = '', style }) {
  const ref = useRef(null);
  const start = useRef(null);
  const suppressClick = useRef(false);
  const [index, setIndex] = useState(0);
  const [nearViewport, setNearViewport] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const slides = photos.slice(0, 2);

  useEffect(() => {
    const gallery = ref.current;
    if (!gallery || slides.length < 2) return;
    if (!('IntersectionObserver' in window)) {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setNearViewport(entry.isIntersecting), { threshold: 0.1 });
    observer.observe(gallery);
    return () => observer.disconnect();
  }, [slides.length]);

  useEffect(() => {
    const onVisibilityChange = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    onVisibilityChange();
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    if (slides.length < 2 || !nearViewport || !pageVisible) return;
    const timer = setTimeout(() => setIndex(current => (current + 1) % slides.length), 5000);
    return () => clearTimeout(timer);
  }, [index, nearViewport, pageVisible, slides.length]);

  const onPointerDown = event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    start.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerUp = event => {
    if (!start.current) return;
    const dx = event.clientX - start.current.x, dy = event.clientY - start.current.y;
    start.current = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
    setIndex(current => (current + (dx < 0 ? 1 : -1) + slides.length) % slides.length);
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
  };
  const onClickCapture = event => {
    if (!suppressClick.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = false;
  };

  return (
    <div
      ref={ref}
      className={`media-gallery ${className}`.trim()}
      role="group"
      aria-roledescription="carousel"
      aria-label={title ? `Foto ${title}` : 'Galeri foto'}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { start.current = null; }}
      onClickCapture={onClickCapture}
    >
      <div className="media-gallery-track" style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}>
        {slides.map((src, slideIndex) => (
          <div className="media-gallery-slide" key={src} aria-hidden={slideIndex !== index}>
            <img src={src} alt={title ? `${title} ${slideIndex + 1}` : `Foto ${slideIndex + 1}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" style={style} />
          </div>
        ))}
      </div>
    </div>
  );
}
