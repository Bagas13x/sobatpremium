import { db, isDatabaseReadOnly } from '@/lib/db';
import { verifyPassword, startSession, publicUser } from '@/lib/auth';
import { ok, fail, handle, body } from '@/lib/api';
import { update } from '@/lib/db';
import { logAct } from '@/lib/orders';

const tries = globalThis.__spTries ||= new Map();
export const POST = handle(async req => {
  const b = await body(req);
  const email = String(b.email || '').replace(/\s+/g, '').toLowerCase(), pw = String(b.password || '');
  const key = email + '|' + (req.headers.get('x-forwarded-for') || 'local');
  const t = tries.get(key) || { n: 0, until: 0 };
  if (t.until > Date.now()) return fail(`Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil((t.until - Date.now()) / 60000)} menit.`, 429);
  if (!email || !pw) return fail('Isi email dan password.');
  const u = (await db()).users.find(x => x.email.toLowerCase() === email);
  if (!u || !(verifyPassword(pw, u.pass) || verifyPassword(pw.trim(), u.pass))) {
    t.n++; if (t.n >= 6) { t.until = Date.now() + 5 * 60000; t.n = 0; } tries.set(key, t);
    return fail(u ? 'Password salah. Periksa huruf besar/kecil.' : 'Email belum terdaftar.', 401);
  }
  tries.delete(key);
  await startSession(u);
  if (!isDatabaseReadOnly()) await update(d => logAct(d, u.id, 'Masuk ke akun'));
  return ok({ user: publicUser(u) });
});
