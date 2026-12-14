'use client';
import { useEffect } from 'react';
import { toast } from '@/lib/client';

const INSPECT_CODE = '139087';

export default function SiteInteractionGuard() {
  useEffect(() => {
    let sequence = '', lastDigitAt = 0, allowInspectUntil = 0;
    const onContextMenu = event => { if (Date.now() > allowInspectUntil) event.preventDefault(); };
    const onDragStart = event => { if (event.target instanceof HTMLImageElement) event.preventDefault(); };
    const onSelectStart = event => { if (event.target.closest?.('.privacy-protected')) event.preventDefault(); };
    const onCopy = event => { if (event.target?.closest?.('.privacy-protected')) event.preventDefault(); };
    const onKeyDown = event => {
      const modified = event.ctrlKey || event.metaKey;
      if (modified && /^\d$/.test(event.key)) {
        const now = Date.now(), next = now - lastDigitAt > 3000 ? event.key : sequence + event.key;
        lastDigitAt = now;
        if (INSPECT_CODE.startsWith(next)) {
          event.preventDefault(); event.stopPropagation(); sequence = next;
          if (sequence === INSPECT_CODE) { sequence = ''; allowInspectUntil = now + 60_000; toast('Mode inspect dibuka selama 60 detik.'); }
          return;
        }
        sequence = '';
      }
      if (Date.now() <= allowInspectUntil) return;
      const key = event.key.toLowerCase();
      const inspect = event.key === 'F12' || (modified && event.shiftKey && ['i', 'j', 'c', 'k', 'e'].includes(key)) || (modified && key === 'u');
      const pageCapture = modified && ['p', 's'].includes(key);
      if (inspect || pageCapture) { event.preventDefault(); event.stopPropagation(); }
    };
    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('dragstart', onDragStart, true);
    document.addEventListener('selectstart', onSelectStart, true);
    document.addEventListener('copy', onCopy, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('contextmenu', onContextMenu, true);
      document.removeEventListener('dragstart', onDragStart, true);
      document.removeEventListener('selectstart', onSelectStart, true);
      document.removeEventListener('copy', onCopy, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);
  return null;
}