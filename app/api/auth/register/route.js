import { update } from '@/lib/db';
import { hashPassword, startSession, publicUser } from '@/lib/auth';
import { ok, fail, handle, body, str } from '@/lib/api';
import { logAct } from '@/lib/orders';
import { sid } from '@/lib/format';

export const POST = handle(async req => {
  const b = await body(req);
  const username = str(b.username, 40), email = String(b.email || '').replace(/\s+/g, '').toLowerCase().slice(0, 120), phone = str(b.phone, 16), pw = String(b.password || '');
  if (!username) return fail('Username wajib diisi');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Format email tidak valid');
  if (!/^0\d{9,13}$/.test(phone)) return fail('Nomor WhatsApp harus diawali 0 dan 10–14 digit');
  if (pw.length < 6) return fail('Password minimal 6 karakter');
  const u = await update(d => {
    if (d.users.some(x => x.email.toLowerCase() === email)) return null;
    const u = { id: sid(), username, email, phone, pass: hashPassword(pw), role: 'user', avatar: '', createdAt: Date.now(), streak: null };
    d.users.push(u); logAct(d, u.id, 'Membuat akun baru'); return u;
  });
  if (!u) return fail('Email sudah terdaftar');
  await startSession(u);
  return ok({ user: publicUser(u) });
});
