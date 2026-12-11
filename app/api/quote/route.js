import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { quote } from '@/lib/orders';
import { ok, handle, body } from '@/lib/api';
export const POST = handle(async req => { const b = await body(req); const u = await currentUser(); return ok(quote((await db()), b.lines, b.voucher, u?.id)); });
