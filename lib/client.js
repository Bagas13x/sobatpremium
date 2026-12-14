'use client';
// Utilitas khusus browser: fetch API, toast, modal, konfirmasi, unggah file, troli.
import qrcode from 'qrcode-generator';
import { useEffect, useState } from 'react';
import { MAX_IMAGE_UPLOAD_BYTES, MAX_MEDIA_UPLOAD_BYTES, VIDEO_COMPRESS_THRESHOLD } from './media-config';
import { withSobat } from './notifications';

function friendlyError(message, status) {
  const text = String(message || '');
  if (/Data Supabase berubah di proses lain/i.test(text)) return 'Yah, barusan ada perubahan baru. Coba lagi bentar, ya.';
  if (/resource_exhausted|quota exceeded/i.test(text)) return 'Waduh, layanan data lagi penuh. Coba lagi nanti, ya.';
  if (/failed to fetch|networkerror|load failed|econnreset|etimedout/i.test(text)) return 'Koneksi lagi rewel. Cek internetmu, terus coba lagi, ya.';
  if (/internal server error|application error/i.test(text) || (!text && status >= 500)) return 'Yah, server lagi bermasalah. Coba lagi sebentar, ya.';
  return text || 'Yah, ada kendala. Coba lagi sebentar, ya.';
}
export async function api(url, { method = 'GET', body, form, credentials = 'same-origin' } = {}) {
  let r;
  try { r = await fetch(url, { method, credentials, headers: form ? undefined : { 'Content-Type': 'application/json' }, body: form || (body !== undefined ? JSON.stringify(body) : undefined), cache: 'no-store' }); }
  catch { throw new Error('Koneksi lagi rewel. Cek internetmu, terus coba lagi, ya.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(friendlyError(d.error || `Gagal (${r.status})`, r.status)); e.data = d; e.status = r.status; throw e; }
  return d;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc };
function root(id, cls) { let r = document.getElementById(id); if (!r) { r = document.createElement('div'); r.id = id; if (cls) r.className = cls; document.body.append(r); } return r; }
export function toast(msg, type = '') {
  const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = withSobat(msg, type); t.setAttribute('role', 'status');
  root('toast-root', 'toast-root').append(t);
  t.animate([{ opacity: 0, transform: 'translateY(-16px)' }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.22,1,.36,1)' });
  setTimeout(() => { t.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-12px)' }], { duration: 300 }).onfinish = () => t.remove(); }, 2800);
}
export function modal({ title = '', html = '', wide = false, onClose } = {}) {
  const w = document.createElement('div'); w.className = 'modal-wrap';
  w.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" data-lenis-prevent><div class="modal-head"><h3>${esc(title)}</h3><button class="modal-x" data-x aria-label="Tutup"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="modal-body">${html}</div></div>`;
  root('modal-root').append(w); window.__lenis?.stop();
  let closed = false;
  const close = () => { if (closed) return; closed = true; onClose?.(); document.removeEventListener('keydown', key); w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180 }).onfinish = () => { w.remove(); if (!document.querySelector('.modal-wrap')) window.__lenis?.start(); }; };
  const key = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) close(); });
  w.firstChild.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' });
  return { el: w, box: w.firstChild, body: w.querySelector('.modal-body'), close };
}
export function confirmBox(msg, okText = 'Ya, lanjut', danger = true) {
  return new Promise(res => {
    let done = false;
    const m = modal({ title: 'Konfirmasi', html: `<p style="font-size:16px;margin-bottom:22px">${esc(msg)}</p><div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn btn-soft" data-no>Batal</button><button class="btn ${danger ? 'btn-danger' : 'btn-blue'}" data-yes>${esc(okText)}</button></div>`, onClose: () => { if (!done) res(false); } });
    m.box.querySelector('[data-no]').onclick = () => { done = true; res(false); m.close(); };
    m.box.querySelector('[data-yes]').onclick = () => { done = true; res(true); m.close(); };
  });
}
async function compressSilentVideo(file) {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return file;
  const url = URL.createObjectURL(file), video = document.createElement('video');
  let stream, recorder, timeoutId;
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = resolve;
      video.onerror = () => reject(new Error('Video tidak bisa dibuka.'));
    });
    const capture = video.captureStream?.bind(video) || video.mozCaptureStream?.bind(video);
    if (!capture) return file;
    stream = capture();
    if (stream.getAudioTracks().length) return file;
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) return file;

    const chunks = [];
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 220_000 });
    recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
    const stopped = new Promise((resolve, reject) => {
      recorder.onstop = resolve;
      recorder.onerror = () => reject(new Error('Video tidak bisa dikompres.'));
    });
    const ended = new Promise(resolve => { video.onended = resolve; });
    await video.play();
    recorder.start(250);
    const duration = Number.isFinite(video.duration) ? video.duration : 60;
    await Promise.race([
      ended,
      new Promise((_, reject) => { timeoutId = setTimeout(() => reject(new Error('Video compression timed out.')), Math.min(Math.max(duration * 1000 + 5000, 10_000), 60_000)); })
    ]);
    if (recorder.state === 'recording') recorder.stop();
    await stopped;
    const blob = new Blob(chunks, { type: mimeType });
    if (!blob.size || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webm', { type: mimeType });
  } catch {
    return file;
  } finally {
    clearTimeout(timeoutId);
    if (recorder?.state === 'recording') recorder.stop();
    stream?.getTracks().forEach(track => track.stop());
    video.pause();
    URL.revokeObjectURL(url);
  }
}
/** Kecilkan foto ke satu Firestore chunk bila memungkinkan; video dikompres best-effort. */
export async function uploadFile(file, maxPx = 1600, maxImageBytes) {
  if (!file) return null;
  let blob = file;
  if (/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
    const imageLimit = maxImageBytes || MAX_IMAGE_UPLOAD_BYTES;
    blob = await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
        let width = Math.max(1, Math.round(img.width * scale)), height = Math.max(1, Math.round(img.height * scale)), quality = .82;
        const encode = () => {
          const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
          const context = canvas.getContext('2d');
          if (!context) { URL.revokeObjectURL(url); reject(new Error('Browser tidak bisa memproses foto ini.')); return; }
          context.drawImage(img, 0, 0, width, height);
          canvas.toBlob(result => {
            if (!result) { URL.revokeObjectURL(url); reject(new Error('Foto gagal dikompres.')); return; }
            if (result.size <= imageLimit) {
              URL.revokeObjectURL(url);
              resolve(new File([result], 'foto.webp', { type: 'image/webp' }));
              return;
            }
            if (width <= 160 && quality <= .4) {
              URL.revokeObjectURL(url);
              reject(new Error(`Foto tidak bisa diperkecil hingga maksimal ${Math.ceil(imageLimit / 1024)} KB.`));
              return;
            }
            quality = Math.max(.4, quality - .08);
            if (quality === .4) { width = Math.max(1, Math.round(width * .82)); height = Math.max(1, Math.round(height * .82)); }
            encode();
          }, 'image/webp', quality);
        };
        encode();
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Foto tidak bisa dibuka.')); };
      img.src = url;
    });
  } else if (file.type.startsWith('video/') && file.size > VIDEO_COMPRESS_THRESHOLD) {
    blob = await compressSilentVideo(file);
  }
  if (blob.size > MAX_MEDIA_UPLOAD_BYTES) throw new Error('Ukuran maksimal foto dan video adalah 1 MB.');
  const fd = new FormData(); fd.append('file', blob);
  return api('/api/upload', { method: 'POST', form: fd, credentials: 'include' });
}
export function qrSVG(text, cell = 5) {
  if (!text) return '<p class="muted">QR tidak tersedia</p>';
  const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
}
export const waLink = (n, text) => `https://wa.me/${String(n || '').replace(/\D/g, '').replace(/^0/, '62')}?text=${encodeURIComponent(text)}`;

/* ---------- Troli (disimpan di browser, harga & stok selalu divalidasi server) ---------- */
const CK = 'sp_cart_v3';
export const cart = {
  get() { try { return JSON.parse(localStorage.getItem(CK)) || []; } catch { return []; } },
  set(c) { try { localStorage.setItem(CK, JSON.stringify(c)); } catch { } window.dispatchEvent(new Event('sp:cart')); },
  add(pid, qty = 1, stock = 99) { const c = cart.get(); const it = c.find(x => x.pid === pid); if (it) it.qty = Math.min(it.qty + qty, Math.max(1, stock)); else c.push({ pid, qty: Math.min(qty, Math.max(1, stock)), checked: true }); cart.set(c); },
  count() { return cart.get().reduce((a, c) => a + c.qty, 0); }
};
export function useCartCount() {
  const [n, setN] = useState(0);
  useEffect(() => { const f = () => setN(cart.count()); f(); window.addEventListener('sp:cart', f); window.addEventListener('storage', f); return () => { window.removeEventListener('sp:cart', f); window.removeEventListener('storage', f); }; }, []);
  return n;
}
/* ---------- User aktif ---------- */
let meCache, mePromise;
export function refreshMe() { mePromise = api('/api/auth/me').then(d => (meCache = d.user)).catch(() => (meCache = null)); return mePromise.then(u => { window.dispatchEvent(new Event('sp:me')); return u; }); }
export function useMe() {
  const [u, setU] = useState(meCache);
  const [ready, setReady] = useState(meCache !== undefined);
  useEffect(() => {
    const f = () => { setU(meCache); setReady(true); };
    window.addEventListener('sp:me', f);
    if (meCache === undefined) (mePromise || refreshMe()).then(f); else f();
    return () => window.removeEventListener('sp:me', f);
  }, []);
  return [u, ready];
}
