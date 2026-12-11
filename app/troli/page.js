import { db } from '@/lib/db';
import CartClient from './CartClient';
export const metadata = { title: 'Troli' };
export default async function Page() { const s = (await db()).settings; return <CartClient tax={s.tax} rewardValue={s.rewardValue} />; }
