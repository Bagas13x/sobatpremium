import { requireAdminSection, verifyPassword } from '@/lib/auth';
import { body, fail, handle, ok } from '@/lib/api';

export const POST = handle(async req => {
  const admin = await requireAdminSection('pembayaran');
  const input = await body(req);
  if (!verifyPassword(input.password, admin.pass)) return fail('Password pembayaran salah.', 403);
  return ok({ verified: true });
});