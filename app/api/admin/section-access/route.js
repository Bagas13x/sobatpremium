import crypto from 'node:crypto';
import { grantAdminSectionAccess, requireAdmin } from '@/lib/auth';
import { body, fail, handle, ok } from '@/lib/api';

const SECTIONS = new Set(['user', 'badge', 'foto', 'pembayaran', 'stok']);

export const POST = handle(async req => {
  await requireAdmin();
  const { password, section } = await body(req);
  if (!SECTIONS.has(section)) return fail('Bagian admin tidak valid.');

  const configuredPassword = process.env.ADMIN_SECTION_PASSWORD;
  if (!configuredPassword) return fail('Password akses admin belum dikonfigurasi di environment server.', 503);

  const provided = Buffer.from(String(password || ''));
  const expected = Buffer.from(configuredPassword);
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return fail('Password salah.', 403);
  }

  await grantAdminSectionAccess(section);
  return ok({ verified: true });
});