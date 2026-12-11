import { currentUser, publicUser } from '@/lib/auth';
import { ok, handle } from '@/lib/api';
export const dynamic = 'force-dynamic';
export const GET = handle(async () => ok({ user: publicUser(await currentUser()) }));
