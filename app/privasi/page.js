import { db } from '@/lib/db';
export const metadata = { title: 'Kebijakan Privasi' };
export default async function Page() { return <div className="narrow privacy-protected" style={{ padding: '30px 0 60px' }}><div className="panel"><div className="rich" style={{ fontSize: 16 }} dangerouslySetInnerHTML={{ __html: (await db()).privacy }} /></div></div>; }
