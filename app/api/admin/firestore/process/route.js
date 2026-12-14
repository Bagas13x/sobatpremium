import { requireAdminSection } from '@/lib/auth';
import { processFirestore } from '@/lib/db';
import { handle, ok } from '@/lib/api';

export const POST = handle(async () => {
  await requireAdminSection('pembayaran');
  return ok(await processFirestore());
});