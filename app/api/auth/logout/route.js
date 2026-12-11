import { endSession } from '@/lib/auth';
import { ok, handle } from '@/lib/api';
export const POST = handle(async () => { await endSession(); return ok({}); });
