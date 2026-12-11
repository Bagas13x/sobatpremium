import { ARRAYS, MAPS, SINGLES, sortItems, wrap, unwrap } from './spec';

// Adaptor Firestore (Firebase Admin SDK). Semua akses lewat server; rules menutup tulis dari browser.
export function firestoreEnabled() {
  if (process.env.DATA_STORE === 'local') return false;
  return !!(process.env.FIREBASE_SERVICE_ACCOUNT || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIRESTORE_EMULATOR_HOST);
}
export async function adminFirestore() {
  const { initializeApp, getApps, cert, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  if (!getApps().length) {
    const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
    const sa = raw ? JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')) : null;
    initializeApp({ credential: sa ? cert(sa) : applicationDefault(), projectId: sa?.project_id || process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID });
  }
  const fs = getFirestore();
  try { fs.settings({ ignoreUndefinedProperties: true }); } catch { /* sudah diatur */ }
  return fs;
}

const strip = o => { const { _o, ...r } = o; return r; };
const stable = v => JSON.stringify(v);

export function firestoreAdapter(getFs = adminFirestore) {
  let fs;
  const conn = async () => (fs ||= await getFs());
  const docsOf = col => Object.entries(ARRAYS).find(([k]) => k === col);

  async function load() {
    const f = await conn();
    const meta = await f.collection('site').doc('meta').get();
    if (!meta.exists) return null; // database kosong -> seed
    const d = {};
    await Promise.all([
      ...Object.keys(ARRAYS).map(async col => { const s = await f.collection(col).get(); d[col] = sortItems(col, s.docs.map(x => x.data())).map(strip); }),
      ...Object.entries(MAPS).map(async ([key, col]) => { const s = await f.collection(col).get(); d[key] = {}; s.docs.forEach(x => (d[key][x.id] = x.data())); }),
      ...Object.entries(SINGLES).map(async ([key, [c, id]]) => { const s = await f.collection(c).doc(id).get(); const v = s.exists ? unwrap(s.data()) : undefined; if (v !== undefined) d[key] = v; })
    ]);
    return d;
  }
  // Hitung perbedaan lalu tulis per dokumen dalam batch (maks 450 operasi per batch)
  function ops(before, after) {
    const out = [];
    for (const col of Object.keys(ARRAYS)) {
      const ord = ARRAYS[col].ordered;
      const prev = new Map((before?.[col] || []).map((x, i) => [x.id, stable(ord ? { ...x, _o: i } : x)]));
      const seen = new Set();
      (after[col] || []).forEach((x, i) => {
        const doc = ord ? { ...x, _o: i } : x, js = stable(doc); seen.add(x.id);
        if (prev.get(x.id) !== js) out.push({ t: 'set', c: col, id: String(x.id), data: JSON.parse(js) });
      });
      for (const id of prev.keys()) if (!seen.has(id)) out.push({ t: 'del', c: col, id: String(id) });
    }
    for (const [key, col] of Object.entries(MAPS)) {
      const a = before?.[key] || {}, b = after[key] || {};
      for (const [id, v] of Object.entries(b)) if (stable(a[id]) !== stable(v)) out.push({ t: 'set', c: col, id, data: JSON.parse(stable(v)) });
      for (const id of Object.keys(a)) if (!(id in b)) out.push({ t: 'del', c: col, id });
    }
    for (const [key, [c, id]] of Object.entries(SINGLES)) if (stable(before?.[key]) !== stable(after[key]) && after[key] !== undefined) out.push({ t: 'set', c, id, data: JSON.parse(stable(wrap(after[key]))) });
    return out;
  }
  async function apply(list) {
    const f = await conn();
    for (let i = 0; i < list.length; i += 450) {
      const b = f.batch();
      for (const o of list.slice(i, i + 450)) { const ref = f.collection(o.c).doc(o.id); o.t === 'set' ? b.set(ref, o.data) : b.delete(ref); }
      await b.commit();
    }
    return list.length;
  }
  return {
    kind: 'firestore', ops,
    load,
    async saveAll(d) { return apply(ops(null, d)); },
    async commit(before, after) { return apply(ops(before, after)); },
    // Sinkron antar-instance server: setiap perubahan koleksi memperbarui cache
    async subscribe(onCol) {
      const f = await conn();
      for (const col of Object.keys(ARRAYS)) f.collection(col).onSnapshot(s => onCol(col, sortItems(col, s.docs.map(x => x.data())).map(strip)), e => console.error('[firestore]', col, e.message));
    }
  };
}
