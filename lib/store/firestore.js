import { ARRAYS, MAPS, SINGLES, sortItems, wrap, unwrap } from './spec';

// Adaptor Firestore (Firebase Admin SDK). Semua akses lewat server; rules menutup tulis dari browser.
export function firestoreEnabled() {
  if (process.env.DATA_STORE === 'local') return false;
  return !!(process.env.FIREBASE_SERVICE_ACCOUNT || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIRESTORE_EMULATOR_HOST);
}
export function fallbackFirestoreEnabled() {
  return process.env.DATA_STORE !== 'local' && !!process.env.FIREBASE_SERVICE_ACCOUNT_FALLBACK;
}
export function isFirestoreQuotaError(error) {
  const code = String(error?.code || '').toLowerCase();
  return code === '8' || code === 'resource-exhausted' || code === 'resource_exhausted' ||
    /resource[-_]exhausted|quota exceeded/i.test(String(error?.message || error));
}
export async function adminFirestore(target = 'primary') {
  const { initializeApp, getApps, cert, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const isFallback = target === 'fallback';
  const raw = String(process.env[isFallback ? 'FIREBASE_SERVICE_ACCOUNT_FALLBACK' : 'FIREBASE_SERVICE_ACCOUNT'] || '').trim();
  if (isFallback && !raw) throw new Error('Firestore cadangan belum dikonfigurasi.');
  const sa = raw ? JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')) : null;
  const name = isFallback ? 'sobat-premium-fallback' : 'sobat-premium-primary';
  let app = getApps().find(x => x.name === name);
  if (!app) {
    app = initializeApp({
      credential: sa ? cert(sa) : applicationDefault(),
      projectId: sa?.project_id || process.env[isFallback ? 'FIREBASE_PROJECT_ID_FALLBACK' : 'FIREBASE_PROJECT_ID'] || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
    }, name);
  }
  const fs = getFirestore(app);
  try { fs.settings({ ignoreUndefinedProperties: true }); } catch { /* sudah diatur */ }
  return fs;
}

const strip = o => { const { _o, ...r } = o; return r; };
const stable = v => JSON.stringify(v);

export function firestoreAdapter(getPrimary = adminFirestore, getFallback = fallbackFirestoreEnabled() ? () => adminFirestore('fallback') : null) {
  let primary, fallback, active = 'primary', mirrorReady = false, lastModeCheck = 0;
  let onCol, listeningTo, unsubs = [];
  const primaryConn = async () => (primary ||= await getPrimary());
  const fallbackConn = async () => getFallback ? (fallback ||= await getFallback()) : null;
  const stateRef = async () => (await fallbackConn()).collection('_sp_system').doc('failover');

  async function loadFrom(f) {
    const meta = await f.collection('site').doc('meta').get();
    if (!meta.exists) return null;
    const d = {};
    await Promise.all([
      ...Object.keys(ARRAYS).map(async col => { const s = await f.collection(col).get(); d[col] = sortItems(col, s.docs.map(x => x.data())).map(strip); }),
      ...Object.entries(MAPS).map(async ([key, col]) => { const s = await f.collection(col).get(); d[key] = {}; s.docs.forEach(x => (d[key][x.id] = x.data())); }),
      ...Object.entries(SINGLES).map(async ([key, [c, id]]) => { const s = await f.collection(c).doc(id).get(); const v = s.exists ? unwrap(s.data()) : undefined; if (v !== undefined) d[key] = v; })
    ]);
    return d;
  }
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
  async function applyTo(f, list) {
    for (let i = 0; i < list.length; i += 450) {
      const b = f.batch();
      for (const o of list.slice(i, i + 450)) { const ref = f.collection(o.c).doc(o.id); o.t === 'set' ? b.set(ref, o.data) : b.delete(ref); }
      await b.commit();
    }
    return list.length;
  }
  async function copyMedia(source, target) {
    const media = await source.collection('media').get();
    for (const doc of media.docs) {
      const chunks = await doc.ref.collection('chunks').get();
      for (let i = 0; i < chunks.docs.length; i += 450) {
        const b = target.batch();
        for (const chunk of chunks.docs.slice(i, i + 450)) b.set(target.collection('media').doc(doc.id).collection('chunks').doc(chunk.id), chunk.data());
        await b.commit();
      }
      await target.collection('media').doc(doc.id).set(doc.data());
    }
  }
  async function setListener(target) {
    if (!onCol || listeningTo === target) return;
    unsubs.forEach(unsub => unsub());
    unsubs = []; listeningTo = target;
    const f = target === 'fallback' ? await fallbackConn() : await primaryConn();
    for (const col of Object.keys(ARRAYS)) {
      unsubs.push(f.collection(col).onSnapshot(
        s => { if (active === target) onCol(col, sortItems(col, s.docs.map(x => x.data())).map(strip)); },
        e => console.error('[firestore]', col, e.message)
      ));
    }
  }
  async function setActive(target, persist = false) {
    if (target === 'fallback' && persist) await (await stateRef()).set({ active: 'fallback', mirrorReady, changedAt: Date.now() }, { merge: true });
    active = target;
    await setListener(target);
  }
  async function refreshActive(force = false) {
    if (!getFallback || (!force && Date.now() - lastModeCheck < 5000)) return;
    lastModeCheck = Date.now();
    try {
      const snap = await (await stateRef()).get(), state = snap.data() || {};
      mirrorReady = !!state.mirrorReady;
      if (state.active === 'fallback' && mirrorReady && active !== 'fallback') await setActive('fallback');
      else if (state.active === 'primary' && mirrorReady && active !== 'primary') await setActive('primary');
    } catch (e) {
      if (active === 'fallback') throw e;
    }
  }
  async function ensureMirror(source, data) {
    if (!getFallback) return;
    const ref = await stateRef(), snap = await ref.get(), state = snap.data() || {};
    mirrorReady = !!state.mirrorReady;
    if (state.active === 'fallback') { await setActive('fallback'); return; }
    if (mirrorReady) return;
    const target = await fallbackConn(), existing = await loadFrom(target);
    await applyTo(target, ops(existing, data));
    await copyMedia(source, target);
    await ref.set({ active: 'primary', mirrorReady: true, syncedAt: Date.now() });
    mirrorReady = true;
  }
  async function activateFallback() {
    if (!getFallback || !mirrorReady) throw new Error('Cadangan Firestore belum siap disinkronkan.');
    await setActive('fallback', true);
  }
  async function load() {
    await refreshActive(true);
    if (active === 'fallback') {
      if (!mirrorReady) throw new Error('Data cadangan belum siap. Coba lagi setelah sinkronisasi selesai.');
      return loadFrom(await fallbackConn());
    }
    const f = await primaryConn();
    try {
      const data = await loadFrom(f);
      if (data) {
        try { await ensureMirror(f, data); }
        catch (e) { mirrorReady = false; console.error('[firestore mirror]', e); }
        if (active === 'fallback') return loadFrom(await fallbackConn());
      }
      return data;
    } catch (e) {
      if (!getFallback || !isFirestoreQuotaError(e)) throw e;
      const snap = await (await stateRef()).get(), state = snap.data() || {};
      mirrorReady = !!state.mirrorReady;
      if (!mirrorReady) throw new Error('Firestore utama sedang penuh dan data cadangan belum siap. Coba lagi setelah kuota utama pulih.');
      await activateFallback();
      return loadFrom(await fallbackConn());
    }
  }
  async function saveAll(data) {
    const list = ops(null, data);
    if (active === 'fallback') return applyTo(await fallbackConn(), list);
    let mirrored = false;
    if (getFallback) {
      try {
        const target = await fallbackConn();
        await applyTo(target, list);
        await copyMedia(await primaryConn(), target);
        await (await stateRef()).set({ active: 'primary', mirrorReady: true, syncedAt: Date.now() });
        mirrorReady = mirrored = true;
      } catch (e) {
        mirrorReady = false;
        console.error('[firestore mirror]', e);
        try { await (await stateRef()).set({ mirrorReady: false }, { merge: true }); }
        catch (stateError) { console.error('[firestore mirror state]', stateError); }
      }
    }
    try { return await applyTo(await primaryConn(), list); }
    catch (e) {
      if (mirrored && isFirestoreQuotaError(e)) { await activateFallback(); return list.length; }
      throw e;
    }
  }
  async function commit(before, after) {
    const list = ops(before, after);
    if (active === 'fallback') return applyTo(await fallbackConn(), list);
    let mirrored = false;
    if (getFallback && mirrorReady) {
      try { await applyTo(await fallbackConn(), list); mirrored = true; }
      catch (e) {
        mirrorReady = false;
        try { await (await stateRef()).set({ mirrorReady: false }, { merge: true }); }
        catch (stateError) { console.error('[firestore mirror state]', stateError); }
        console.error('[firestore mirror]', e);
      }
    }
    try { return await applyTo(await primaryConn(), list); }
    catch (e) {
      if (mirrored && isFirestoreQuotaError(e)) { await activateFallback(); return list.length; }
      throw e;
    }
  }
  return {
    kind: 'firestore', ops, load, saveAll, commit,
    async poll() {
      const was = active;
      await refreshActive();
      if (was === active) return null;
      return loadFrom(active === 'fallback' ? await fallbackConn() : await primaryConn());
    },
    async subscribe(callback) { onCol = callback; await setListener(active); },
    async mediaTargets(write = false) {
      await refreshActive();
      if (active === 'fallback') return [{ role: 'fallback', fs: await fallbackConn() }];
      const primaryStore = { role: 'primary', fs: await primaryConn() };
      if (!getFallback || !mirrorReady) return [primaryStore];
      const fallbackStore = { role: 'fallback', fs: await fallbackConn() };
      return write ? [fallbackStore, primaryStore] : [primaryStore, fallbackStore];
    },
    activateFallback,
    async markMirrorUnready() {
      if (active === 'fallback') return;
      mirrorReady = false;
      if (getFallback) await (await stateRef()).set({ mirrorReady: false }, { merge: true });
    }
  };
}
