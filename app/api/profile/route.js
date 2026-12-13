import { update } from '@/lib/db';
import { requireUser, verifyPassword, hashPassword, publicUser, startSession } from '@/lib/auth';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body, str } from '@/lib/api';
import { PROFILE_AVATARS } from '@/lib/profile-avatars';
import { getUserBadges } from '@/lib/badges';
export const PUT = handle(async req => {
  const u = await requireUser(); const b = await body(req);
  if (b.newPassword !== undefined) {
    if (!verifyPassword(String(b.oldPassword || ''), u.pass)) return fail('Password lama salah');
    if (String(b.newPassword).length < 6) return fail('Password baru minimal 6 karakter');
    const nu = await update(d => { const x = d.users.find(q => q.id === u.id); x.pass = hashPassword(String(b.newPassword)); x.sessionV = (x.sessionV || 0) + 1; logAct(d, u.id, 'Mengganti password'); return x; });
    await startSession(nu);
    return ok({ user: publicUser(nu) });
  }
  const patch = {};
  if ('avatar' in b) {
    const avatar = str(b.avatar, 200);
    const uploadedImage = /^\/api\/media\/[\w-]+\.(jpg|png|webp|gif)$/.test(avatar);
    if (!PROFILE_AVATARS.includes(avatar) && (u.role !== 'admin' || !uploadedImage)) return fail('Pilih foto profil yang tersedia.');
    patch.avatar = avatar;
  }
  if ('username' in b) { patch.username = str(b.username, 40); if (!patch.username) return fail('Username wajib diisi'); }
  if ('email' in b) { patch.email = String(b.email || '').replace(/\s+/g, '').toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(patch.email)) return fail('Format email tidak valid'); }
  if ('phone' in b) { patch.phone = str(b.phone, 16); if (patch.phone && !/^0\d{9,13}$/.test(patch.phone)) return fail('Nomor WhatsApp harus diawali 0 dan 10–14 digit'); }
  if ('badgeShowcase' in b && !Array.isArray(b.badgeShowcase)) return fail('Pilihan badge tidak valid.');
  const r = await update(d => {
    if (patch.email && d.users.some(x => x.id !== u.id && x.email.toLowerCase() === patch.email)) return 'dup';
    if (u.role === 'admin' && patch.avatar && /^\/api\/media\/[\w-]+\.(jpg|png|webp|gif)$/i.test(patch.avatar)) {
      d.avatarCatalog ||= [];
      d.avatarCatalog = [patch.avatar, ...d.avatarCatalog.filter(src => src !== patch.avatar)].slice(0, 24);
    }
    const x = d.users.find(q => q.id === u.id);
    if ('badgeShowcase' in b) {
      const selected = [...new Set(b.badgeShowcase.map(id => str(id, 100)).filter(Boolean))];
      if (selected.length > 5) return 'badge-limit';
      const earned = new Set(getUserBadges(x, d).filter(badge => badge.earned).map(badge => badge.id));
      if (selected.some(id => !earned.has(id))) return 'badge-locked';
      x.badgeShowcase = selected;
    }
    Object.assign(x, patch); logAct(d, u.id, 'badgeShowcase' in b ? 'Mengatur badge profil' : 'avatar' in patch ? 'Mengganti foto profil' : 'Memperbarui profil'); return x;
  });
  if (r === 'dup') return fail('Email sudah dipakai akun lain');
  if (r === 'badge-limit') return fail('Maksimal 5 badge bisa ditampilkan.');
  if (r === 'badge-locked') return fail('Badge yang dipilih belum terbuka.');
  return ok({ user: publicUser(r) });
});
