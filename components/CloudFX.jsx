'use client';
import { useEffect } from 'react';
import gsap from 'gsap';

export default function CloudFX() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const clouds = [...document.querySelectorAll('.cloud-fx__shape')];
    const tweens = clouds.map((cloud, index) => gsap.to(cloud, {
      x: index ? -52 : 64,
      y: index ? -9 : 12,
      duration: index ? 74 : 62,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut'
    }));
    return () => tweens.forEach(tween => tween.kill());
  }, []);

  return <div className="cloud-fx" aria-hidden="true"><span className="cloud-fx__shape cloud-fx__shape-a" /><span className="cloud-fx__shape cloud-fx__shape-b" /></div>;
}