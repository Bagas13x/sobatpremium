// Pulihkan akun admin: npm run reset-admin [-- passwordBaru]
// Bekerja untuk Supabase, Firestore, atau database lokal.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { getSupabaseClient, supabaseSelected } from '../lib/store/supabase.js';
for (const f of ['.env.local', '.env']) if (fs.existsSync(f)) for (const line of fs.readFileSync(f, 'utf8').split('\n')) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); }
const pw = process.argv[2] || process.env.ADMIN_PASSWORD, EMAIL = process.env.ADMIN_EMAIL || 'sobatpremium@gmail.com';
if (!pw) throw new Error('ADMIN_PASSWORD belum diisi');
const salt = crypto.randomBytes(16).toString('hex'), pass = `scrypt$${salt}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
if (supabaseSelected()) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.from('sp_app_state').select('payload').eq('id', 1).maybeSingle();
  if (error) throw new Error(`Supabase: ${error.message}`);
  if (!data?.payload) throw new Error('Snapshot Supabase belum ada.');
  const payload = data.payload, users = payload.users || [];
  let account = users.find(user => user.email === EMAIL);
  if (!account) {
    account = users.find(user => ['admin@sobatpremium.id', 'sobatpremium@sobatpremium.shop'].includes(user.email));
    if (account) account.email = EMAIL;
    else { account = { id: crypto.randomBytes(5).toString('hex'), username: 'Admin Sobat', email: EMAIL, phone: '', avatar: '', createdAt: Date.now() }; users.unshift(account); }
  }
  account.pass = pass; account.role = 'admin'; account.sessionV = (account.sessionV || 0) + 1;
  payload.users = users.filter(user => user.id === account.id || !['admin@sobatpremium.id', 'sobatpremium@sobatpremium.shop'].includes(user.email));
  const { error: saveError } = await supabase.rpc('sp_replace_state', { p_payload: payload });
  if (saveError) throw new Error(`Supabase: ${saveError.message}`);
  console.log('Admin Supabase dipulihkan:', EMAIL); process.exit(0);
}
if (process.env.FIREBASE_SERVICE_ACCOUNT && process.env.DATA_STORE !== 'local') {
  const { initializeApp, cert } = await import('firebase-admin/app'); const { getFirestore } = await import('firebase-admin/firestore');
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT.trim(); const sa = JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString());
  initializeApp({ credential: cert(sa) }); const db = getFirestore();
  const q = await db.collection('users').where('email', '==', EMAIL).get();
  if (q.empty) { const id = crypto.randomBytes(5).toString('hex'); await db.collection('users').doc(id).set({ id, username: 'Admin Sobat', email: EMAIL, phone: '', avatar: '', role: 'admin', pass, sessionV: 1, createdAt: Date.now() }); }
  else for (const d of q.docs) await d.ref.update({ pass, role: 'admin', sessionV: (d.data().sessionV || 0) + 1 });
  for (const oldEmail of ['admin@sobatpremium.id', 'sobatpremium@sobatpremium.shop']) {
    const old = await db.collection('users').where('email', '==', oldEmail).get();
    for (const d of old.docs) await d.ref.delete();
  }
  console.log('Admin Firestore dipulihkan:', EMAIL); process.exit(0);
}
const f = path.resolve(process.env.DATA_DIR || './data', 'db.json');
const d = JSON.parse(fs.readFileSync(f, 'utf8'));
let a = d.users.find(u => u.email === EMAIL);
if (!a) {
  const old = d.users.find(u => ['admin@sobatpremium.id', 'sobatpremium@sobatpremium.shop'].includes(u.email));
  if (old) { a = old; a.email = EMAIL; }
  else { a = { id: crypto.randomBytes(5).toString('hex'), username: 'Admin Sobat', email: EMAIL, phone: '', avatar: '', createdAt: Date.now() }; d.users.unshift(a); }
}
a.pass = pass; a.role = 'admin'; a.sessionV = (a.sessionV || 0) + 1;
d.users = d.users.filter(u => u.id === a.id || !['admin@sobatpremium.id', 'sobatpremium@sobatpremium.shop'].includes(u.email));
fs.writeFileSync(f, JSON.stringify(d)); console.log('Admin dipulihkan:', EMAIL);
