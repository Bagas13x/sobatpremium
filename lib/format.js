// Utilitas bersama (server & client)
export const rp = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
export const fmtDT = ts => new Date(ts).toLocaleString('id-ID', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Jakarta' });
export const fmtD = ts => new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
export const fmtLong = ts => { const d = new Date(ts); return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }) + ', ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }); };
export const dayKey = (ts = Date.now()) => new Date(ts).toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const sid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
export const STATUS = { belum_bayar: 'Belum Bayar', diproses: 'Sedang diproses', sudah_bayar: 'Sudah Bayar', dibatalkan: 'Dibatalkan', kedaluwarsa: 'Kedaluwarsa' };
export const CANCEL = { belum: 'Belum diajukan', diajukan: 'Diajukan, menunggu admin', disetujui: 'Disetujui, dana dikembalikan', ditolak: 'Ditolak admin' };
export const isSafeLink = l => /^(\/[^/]|\/$|https?:\/\/|mailto:)/i.test(String(l || ''));
export const safeLink = (l, d = '/') => isSafeLink(l) ? l : d;
export function plain(html) { return String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim(); }
