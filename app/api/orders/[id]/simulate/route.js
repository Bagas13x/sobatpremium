import { fail, handle } from '@/lib/api';
export const POST = handle(async () => fail('Simulasi pembayaran tidak tersedia', 403));
