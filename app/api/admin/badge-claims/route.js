import { update } from '@/lib/db';
import { requireAdminSection } from '@/lib/auth';
import { logAct } from '@/lib/orders';
import { ok, fail, handle, body, str } from '@/lib/api';

export const PUT = handle(async req => {
  const admin = await requireAdminSection('badge'), input = await body(req);
  const claimId = str(input.claimId, 100), decision = input.decision;
  if (!claimId || !['approved', 'rejected'].includes(decision)) return fail('Keputusan tugas tidak valid.');
  const result = await update(data => {
    const claim = (data.badgeClaims || []).find(item => item.id === claimId);
    if (!claim) return 'missing';
    if (claim.status !== 'pending') return 'reviewed';
    const badge = (data.badges || []).find(item => item.id === claim.badgeId);
    const user = data.users.find(item => item.id === claim.userId);
    if (!badge || !user) return 'missing';
    claim.status = decision;
    claim.reviewedAt = Date.now();
    claim.reviewedBy = admin.id;
    if (decision === 'approved') {
      user.badgeOverrides = [...new Set([...(user.badgeOverrides || []), badge.id])];
    }
    logAct(data, admin.id, `${decision === 'approved' ? 'Menyetujui' : 'Menolak'} tugas badge ${badge.name} milik ${user.username}`);
    return 'updated';
  });
  if (result === 'missing') return fail('Pengajuan badge tidak ditemukan.', 404);
  if (result === 'reviewed') return fail('Pengajuan badge sudah diperiksa.');
  return ok({ status: decision });
});