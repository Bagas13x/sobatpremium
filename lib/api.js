import 'server-only';
import { NextResponse } from 'next/server';
import { HttpError } from './auth';
export const ok = (data = {}, init) => NextResponse.json(data, init);
export const fail = (msg, status = 400) => NextResponse.json({ error: msg }, { status });
/** Bungkus handler supaya error dikembalikan sebagai JSON yang rapi. */
export const handle = fn => async (req, ctx) => {
  try { return await fn(req, ctx); }
  catch (e) {
    if (e instanceof HttpError) return fail(e.message, e.status);
    console.error('[api]', e);
    return fail(e?.message || 'Terjadi kesalahan server', 500);
  }
};
export async function body(req) { try { return await req.json(); } catch { return {}; } }
export const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
export const num = (v, min = 0, max = 1e9) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
