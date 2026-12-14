import crypto from 'node:crypto';
import { db, update } from '@/lib/db';
import { requireAdmin, requireAdminSection, hashPassword } from '@/lib/auth';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body } from '@/lib/api';
import { PROFILE_AVATARS } from '@/lib/profile-avatars';
import { DEFAULT_BADGES } from '@/lib/badges';
export const PUT = handle(async (req, ctx) => {
  const b = await body(req);
  const section = b.action === 'avatar' ? 'foto' : b.action === 'badge' ? 'badge' : 'user';
  const a = await requireAdminSection(section); const { id } = await ctx.params;
  if (b.action === 'resetPassword' && id === a.id) return fail('Gunakan halaman profil untuk mengganti password akun admin sendiri.');
  if (b.action === 'badge' && typeof b.enabled !== 'boolean') return fail('Pilihan badge tidak valid.');
  if (b.action === 'avatar' && b.src !== undefined) {
    const d = await db();
    const allowed = [...PROFILE_AVATARS, ...(d.avatarCatalog || [])];
    if (!allowed.includes(b.src)) return fail('Pilih foto profil yang tersedia.');
  }
  const r = await update(d => {
    const u = d.users.find(x => x.id === id); if (!u) return { err: 'User tidak ditemukan' };
    if (b.action === 'role') {
      if (u.role === 'admin' && d.users.filter(x => x.role === 'admin').length < 2) return { err: 'Minimal harus ada satu admin' };
      u.role = u.role === 'admin' ? 'user' : 'admin'; logAct(d, a.id, `Mengubah role ${u.username} → ${u.role}`); return {};
    }
    if (b.action === 'resetPassword') { const np = crypto.randomBytes(5).toString('hex'); u.pass = hashPassword(np); u.sessionV = (u.sessionV || 0) + 1; logAct(d, a.id, `Reset password ${u.username}`); return { password: np, phone: u.phone, username: u.username }; }
    if (b.action === 'avatar') { u.avatar = b.src || PROFILE_AVATARS[0]; logAct(d, a.id, `Memperbarui foto profil ${u.username}`); return {}; }
    if (b.action === 'badge') {
      const badge = [...(d.badges || DEFAULT_BADGES)].find(item => item.id === b.badgeId && item.active !== false);
      if (!badge) return { err: 'Badge tidak ditemukan atau sedang nonaktif' };
      const overrides = new Set(Array.isArray(u.badgeOverrides) ? u.badgeOverrides : []);
      if (b.enabled) overrides.add(b.badgeId); else overrides.delete(b.badgeId);
      u.badgeOverrides = [...overrides];
      logAct(d, a.id, `${b.enabled ? 'Memberi' : 'Mencabut'} badge ${badge.name} ${b.enabled ? 'kepada' : 'dari'} ${u.username}`);
      return { badgeOverrides: u.badgeOverrides };
    }
    return { err: 'Aksi tidak dikenal' };
  });
  return r.err ? fail(r.err) : ok(r);
});
export const DELETE = handle(async (req, ctx) => {
  const a = await requireAdminSection('user'); const { id } = await ctx.params;
  if (id === a.id) return fail('Tidak bisa menghapus akun sendiri');
  await update(d => { const u = d.users.find(x => x.id === id); d.users = d.users.filter(x => x.id !== id); logAct(d, a.id, `Menghapus user ${u?.username}`); });
  return ok({});
});
