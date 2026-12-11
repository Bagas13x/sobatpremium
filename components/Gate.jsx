'use client';
import { usePathname } from 'next/navigation';
export default function Gate({ hideOn = [], children }) { const p = usePathname(); return hideOn.some(h => p.startsWith(h)) ? null : children; }
