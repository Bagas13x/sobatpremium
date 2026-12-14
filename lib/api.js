import 'server-only';
import { NextResponse } from 'next/server';
import { HttpError } from './auth';
export const ok = (data = {}, init) => NextResponse.json(data, init);
export const fail = (msg, status = 400) => NextResponse.json({ error: msg }, { status });
function publicError(error) {
  const message = String(error?.message || '');
  if (/Data Supabase berubah di proses lain/i.test(message)) return 'Yah, barusan ada perubahan baru. Coba lagi bentar, ya.';
  if (/resource_exhausted|quota exceeded/i.test(message)) return 'Waduh, layanan data lagi penuh. Coba lagi nanti, ya.';
  if (/unavailable|deadline_exceeded|timed? ?out|econnreset|etimedout|enotfound/i.test(message)) return 'Koneksi ke server lagi rewel. Coba lagi sebentar, ya.';
  if (/permission_denied|unauthenticated/i.test(message)) return 'Aksesnya belum bisa diproses. Coba masuk lagi, ya.';
  return message || 'Yah, ada kendala di server. Coba lagi sebentar, ya.';
}
/** Bungkus handler supaya error dikembalikan sebagai JSON yang rapi. */
export const handle = fn => async (req, ctx) => {
  try { return await fn(req, ctx); }
  catch (e) {
    if (e instanceof HttpError) return fail(e.message, e.status);
    console.error('[api]', e);
    return fail(publicError(e), 500);
  }
};
export async function body(req) { try { return await req.json(); } catch { return {}; } }
export const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
export const num = (v, min = 0, max = 1e9) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
