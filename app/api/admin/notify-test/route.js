import { requireAdminSection } from '@/lib/auth';
import { notify } from '@/lib/notify';
import { ok, handle } from '@/lib/api';
import { fmtDT } from '@/lib/format';
export const POST = handle(async () => { await requireAdminSection('pembayaran'); return ok({ result: await notify(`[TES] Notifikasi Sobat Premium berjalan. ${fmtDT(Date.now())}`, 'tes') }); });
