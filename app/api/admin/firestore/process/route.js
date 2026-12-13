import { requireAdmin } from '@/lib/auth';
import { processFirestore } from '@/lib/db';
import { handle, ok } from '@/lib/api';

export const POST = handle(async () => {
  await requireAdmin();
  return ok(await processFirestore());
});