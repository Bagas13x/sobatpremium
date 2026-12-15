'use client';
import { useEffect, useRef } from 'react';

let videoObserver;
const visibilityHandlers = new WeakMap();
const activeVideos = new Set();
let listeningForVisibility = false;

function syncVideoVisibility() {
  for (const video of activeVideos) {
    if (document.hidden) video.pause();
    else video.play().catch(() => {});
  }
}

function setVideoActive(video, active) {
  if (active) {
    activeVideos.add(video);
    if (!listeningForVisibility) {
      document.addEventListener('visibilitychange', syncVideoVisibility);
      listeningForVisibility = true;
    }
  } else {
    activeVideos.delete(video);
    if (!activeVideos.size && listeningForVisibility) {
      document.removeEventListener('visibilitychange', syncVideoVisibility);
      listeningForVisibility = false;
    }
  }
}

function getVideoObserver() {
  if (!videoObserver) {
    videoObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => visibilityHandlers.get(entry.target)?.(entry));
    }, { rootMargin: '160px' });
  }
  return videoObserver;
}

export default function DeferredVideo({ src, className = '', style }) {
  const ref = useRef(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let nearViewport = false;
    const play = () => {
      if (!document.hidden && nearViewport) video.play().catch(() => {});
    };
    const observer = 'IntersectionObserver' in window ? getVideoObserver() : null;
    if (observer) {
      visibilityHandlers.set(video, entry => {
        nearViewport = entry.isIntersecting;
        if (nearViewport) {
          setVideoActive(video, true);
          video.preload = 'metadata';
          play();
        } else {
          setVideoActive(video, false);
          video.pause();
        }
      });
      observer.observe(video);
    }
    else { nearViewport = true; setVideoActive(video, true); video.preload = 'metadata'; play(); }
    return () => {
      observer?.unobserve(video);
      visibilityHandlers.delete(video);
      setVideoActive(video, false);
      video.pause();
    };
  }, [src]);

  return <video ref={ref} className={className} src={src} muted loop playsInline preload="none" style={style} />;
}
