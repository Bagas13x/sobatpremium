import { requireAdminSection, endSession } from '@/lib/auth';
import { resetDb } from '@/lib/db';
import { ok, handle } from '@/lib/api';
export const POST = handle(async () => { await requireAdminSection('pembayaran'); await resetDb(); await endSession(); return ok({}); });
