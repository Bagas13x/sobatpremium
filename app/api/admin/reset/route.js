import { requireAdmin, endSession } from '@/lib/auth';
import { resetDb } from '@/lib/db';
import { ok, handle } from '@/lib/api';
export const POST = handle(async () => { await requireAdmin(); await resetDb(); await endSession(); return ok({}); });
