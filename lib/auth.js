import 'server-only';
import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { db, primaryStoreConfigured } from './db';
export { hashPassword } from './seed';

const COOKIE = 'sp_session';
const MAX_AGE = 60 * 60 * 24 * 30;
const ADMIN_ACCESS_COOKIE = 'sp_admin_access';
const ADMIN_ACCESS_AGE = 15 * 60;
const secret = async () => process.env.SESSION_SECRET || (await db()).secret;

export function verifyPassword(pw, stored) {
  const [alg, salt, hex] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !salt || !hex) return false;
  const a = Buffer.from(hex, 'hex'), b = crypto.scryptSync(String(pw), salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function sign(payload, key) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', key).update(body).digest('base64url');
  return `${body}.${mac}`;
}
function unsign(token, key) {
  const [body, mac] = String(token || '').split('.');
  if (!body || !mac) return null;
  const exp = crypto.createHmac('sha256', key).update(body).digest('base64url');
  if (mac.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(exp))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null; } catch { return null; }
}
export async function startSession(user) {
  const c = await cookies(), h = await headers();
  // Cookie 'secure' hanya bila diakses lewat HTTPS; lewat http biasa browser akan menolak cookie secure.
  const https = (h.get('x-forwarded-proto') || '').includes('https') || process.env.COOKIE_SECURE === '1';
  c.set(COOKIE, sign({ uid: user.id, v: user.sessionV || 0, exp: Date.now() + MAX_AGE * 1000 }, await secret()), { httpOnly: true, sameSite: 'lax', secure: https, path: '/', maxAge: MAX_AGE });
}
export async function endSession() {
  const c = await cookies();
  c.delete(COOKIE);
  c.delete(ADMIN_ACCESS_COOKIE);
}
function secureCookieOptions(headers, maxAge) {
  const https = (headers.get('x-forwarded-proto') || '').includes('https') || process.env.COOKIE_SECURE === '1';
  return { httpOnly: true, sameSite: 'strict', secure: https, path: '/', maxAge };
}
export async function grantAdminSectionAccess(section) {
  const admin = await requireAdmin(), c = await cookies(), h = await headers();
  const existing = unsign(c.get(ADMIN_ACCESS_COOKIE)?.value, await secret());
  const sections = existing?.uid === admin.id && Array.isArray(existing.sections) ? existing.sections : [];
  c.set(ADMIN_ACCESS_COOKIE, sign({ uid: admin.id, sections: [...new Set([...sections, section])], exp: Date.now() + ADMIN_ACCESS_AGE * 1000 }, await secret()), secureCookieOptions(h, ADMIN_ACCESS_AGE));
}
export async function requireAdminSection(section) {
  const admin = await requireAdmin(), c = await cookies();
  const access = unsign(c.get(ADMIN_ACCESS_COOKIE)?.value, await secret());
  if (access?.uid !== admin.id || !Array.isArray(access.sections) || !access.sections.includes(section)) {
    throw new HttpError(403, 'Masukkan password admin untuk membuka bagian ini.');
  }
  return admin;
}
/** User yang sedang login (atau null). */
export async function currentUser() {
  const p = unsign((await cookies()).get(COOKIE)?.value, await secret());
  if (!p) return null;
  const u = (await db()).users.find(x => x.id === p.uid);
  return u && (u.sessionV || 0) === p.v ? u : null;
}
/** Data user yang aman dikirim ke browser. */
export function publicUser(u) {
  if (!u) return null;
  const { pass, sessionV, ...rest } = u;
  return rest;
}
export class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
export async function requireUser() { const u = await currentUser(); if (!u) throw new HttpError(401, 'Silakan masuk terlebih dahulu'); return u; }
export async function requireAdmin() {
  if ((process.env.VERCEL || process.env.VERCEL_ENV) && !primaryStoreConfigured()) throw new HttpError(503, 'Data admin belum tersedia: konfigurasi database utama belum dipasang.');
  const u = await requireUser();
  if (u.role !== 'admin') throw new HttpError(403, 'Khusus admin');
  return u;
}
