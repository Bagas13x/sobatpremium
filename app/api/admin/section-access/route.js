import crypto from 'node:crypto';
import { grantAdminSectionAccess, requireAdmin } from '@/lib/auth';
import { body, fail, handle, ok } from '@/lib/api';

const SECTIONS = new Set(['user', 'badge', 'foto', 'pembayaran', 'stok']);
const SECTION_PASSWORD = '139087';

export const POST = handle(async req => {
  await requireAdmin();
  const { password, section } = await body(req);
  if (!SECTIONS.has(section)) return fail('Bagian admin tidak valid.');

  const provided = Buffer.from(String(password || ''));
  const expected = Buffer.from(SECTION_PASSWORD);
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return fail('Password salah.', 403);
  }

  await grantAdminSectionAccess(section);
  return ok({ verified: true });
});