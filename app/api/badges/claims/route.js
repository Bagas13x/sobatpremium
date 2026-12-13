import { update } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body, str } from '@/lib/api';
import { sid } from '@/lib/format';
import { DEFAULT_BADGES } from '@/lib/badges';

export const POST = handle(async req => {
  const user = await requireUser(), input = await body(req);
  const badgeId = str(input.badgeId, 100), proof = str(input.proof, 300);
  if (!badgeId || !/^https:\/\/[^\s]+$/i.test(proof)) return fail('Masukkan tautan publik HTTPS sebagai bukti tugas.');
  const result = await update(data => {
    const badge = [...(data.badges || DEFAULT_BADGES)].find(item => item.id === badgeId && item.active !== false);
    const account = data.users.find(item => item.id === user.id);
    if (!badge || badge.metric !== 'manual') return 'invalid-badge';
    if (!account || (account.badgeOverrides || []).includes(badgeId)) return 'already-earned';
    data.badgeClaims ||= [];
    if (data.badgeClaims.some(claim => claim.userId === user.id && claim.badgeId === badgeId && claim.status === 'pending')) return 'pending';
    const claim = { id: sid(), userId: user.id, badgeId, proof, status: 'pending', createdAt: Date.now() };
    data.badgeClaims.unshift(claim);
    logAct(data, user.id, `Mengajukan tugas badge ${badge.name}`);
    return 'submitted';
  });
  if (result === 'invalid-badge') return fail('Tugas badge tidak tersedia.');
  if (result === 'already-earned') return fail('Badge ini sudah terbuka.');
  if (result === 'pending') return fail('Pengajuan badge ini masih menunggu pemeriksaan.');
  return ok({ status: result });
});