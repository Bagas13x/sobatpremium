import { update } from '@/lib/db';
import { startSession, publicUser } from '@/lib/auth';
import { logAct } from '@/lib/orders';
import { sid } from '@/lib/format';
import { ok, fail, handle, body } from '@/lib/api';

export const POST = handle(async req => {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) return fail('Login Google belum dikonfigurasi', 503);
  const credential = String((await body(req)).credential || '');
  if (!credential) return fail('Credential Google tidak tersedia');

  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
  const profile = await response.json().catch(() => ({}));
  if (!response.ok || profile.aud !== clientId || profile.iss !== 'accounts.google.com' && profile.iss !== 'https://accounts.google.com' || profile.email_verified !== 'true') {
    return fail('Credential Google tidak valid', 401);
  }

  const email = String(profile.email || '').trim().toLowerCase();
  const googleSub = String(profile.sub || '');
  if (!email || !googleSub) return fail('Identitas Google tidak tersedia', 401);
  const user = await update(d => {
    let item = d.users.find(x => x.googleSub === googleSub);
    if (item) return item;

    item = d.users.find(x => x.email.toLowerCase() === email);
    if (!item) {
      item = { id: sid(), username: String(profile.name || email.split('@')[0]).slice(0, 40), email, phone: '', pass: '', role: 'user', avatar: '/pwa-512.png', googleSub, createdAt: Date.now(), streak: null };
      d.users.push(item);
      logAct(d, item.id, 'Membuat akun lewat Google');
    } else if (!item.googleSub) {
      item.googleSub = googleSub;
      logAct(d, item.id, 'Menghubungkan akun dengan Google');
    } else {
      return null;
    }
    return item;
  });
  if (!user) return fail('Email Google sudah terhubung ke akun lain', 409);
  await startSession(user);
  return ok({ user: publicUser(user) });
});
