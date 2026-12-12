import { randomUUID } from 'node:crypto';
import { ARRAYS, MAPS, SINGLES, sortItems, wrap, unwrap } from './spec.js';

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
const emptyData = () => ({
  ...Object.fromEntries(Object.keys(ARRAYS).map(key => [key, []])),
  ...Object.fromEntries(Object.keys(MAPS).map(key => [key, {}]))
});

export function firestoreAdapter(getPrimary = adminFirestore, getFallback = fallbackFirestoreEnabled() ? () => adminFirestore('fallback') : null) {
  let primary, fallback, active = 'primary', mirrorReady = false, lastModeCheck = 0;
  let onCol, listeningTo, unsubs = [];
  const primaryConn = async () => (primary ||= await getPrimary());
  const fallbackConn = async () => getFallback ? (fallback ||= await getFallback()) : null;
  const stateRefFor = f => f.collection('_sp_system').doc('failover');
  const stores = async () => {
    const result = [{ role: 'primary', fs: await primaryConn() }];
    if (getFallback) result.push({ role: 'fallback', fs: await fallbackConn() });
    return result;
  };
  async function readMode() {
    const results = await Promise.all((await stores()).map(async store => {
      try {
        const snap = await stateRefFor(store.fs).get();
        return { role: store.role, state: snap.data() || {} };
      } catch (error) { return { role: store.role, error }; }
    }));
    const states = results.filter(x => !x.error).map(x => x.state);
    for (const result of results.filter(x => x.error)) console.error('[firestore mode read]', result.role, result.error);
    if (!states.length && results.some(x => x.error)) throw results.find(x => x.error).error;
    return states.sort((a, b) => (b.changedAt || 0) - (a.changedAt || 0)).at(0) || {};
  }
  async function writeMode(state) {
    const mode = { ...state, changedAt: Date.now() };
    const results = await Promise.all((await stores()).map(async store => {
      try { await stateRefFor(store.fs).set(mode, { merge: true }); return null; }
      catch (error) { return { role: store.role, error }; }
    }));
    const failures = results.filter(Boolean);
    for (const failure of failures) console.error('[firestore mode write]', failure.role, failure.error);
    if (failures.length === results.length) throw failures[0].error;
    return mode;
  }

  async function loadFrom(f, allowPartial = false) {
    const meta = await f.collection('site').doc('meta').get();
    if (!meta.exists && !allowPartial) return null;
    const d = {};
    let hasData = meta.exists;
    await Promise.all([
      ...Object.keys(ARRAYS).map(async col => { const s = await f.collection(col).get(); hasData ||= s.size > 0; d[col] = sortItems(col, s.docs.map(x => x.data())).map(strip); }),
      ...Object.entries(MAPS).map(async ([key, col]) => { const s = await f.collection(col).get(); hasData ||= s.size > 0; d[key] = {}; s.docs.forEach(x => (d[key][x.id] = x.data())); }),
      ...Object.entries(SINGLES).map(async ([key, [c, id]]) => { const s = await f.collection(c).doc(id).get(); hasData ||= s.exists; const v = s.exists ? unwrap(s.data()) : undefined; if (v !== undefined) d[key] = v; })
    ]);
    return hasData ? d : null;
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
    for (const [key, [c, id]] of Object.entries(SINGLES)) {
      if (stable(before?.[key]) === stable(after?.[key])) continue;
      out.push(after?.[key] === undefined
        ? { t: 'del', c, id }
        : { t: 'set', c, id, data: JSON.parse(stable(wrap(after[key]))) });
    }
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
  async function deleteChunks(f, docs) {
    for (let i = 0; i < docs.length; i += 450) {
      const b = f.batch();
      for (const doc of docs.slice(i, i + 450)) b.delete(doc.ref);
      await b.commit();
    }
  }
  async function copyMedia(source, target) {
    const sourceMedia = await source.collection('media').get(), targetMedia = await target.collection('media').get();
    const sourceIds = new Set(sourceMedia.docs.map(doc => doc.id));
    for (const doc of targetMedia.docs) {
      if (sourceIds.has(doc.id)) continue;
      const chunks = await doc.ref.collection('chunks').get();
      await deleteChunks(target, chunks.docs);
      await doc.ref.delete();
    }
    for (const doc of sourceMedia.docs) {
      const targetRef = target.collection('media').doc(doc.id), sourceChunks = await doc.ref.collection('chunks').get();
      const targetChunks = await targetRef.collection('chunks').get();
      const sourceChunkIds = new Set(sourceChunks.docs.map(chunk => chunk.id));
      await deleteChunks(target, targetChunks.docs.filter(chunk => !sourceChunkIds.has(chunk.id)));
      for (let i = 0; i < sourceChunks.docs.length; i += 450) {
        const b = target.batch();
        for (const chunk of sourceChunks.docs.slice(i, i + 450)) b.set(targetRef.collection('chunks').doc(chunk.id), chunk.data());
        await b.commit();
      }
      await targetRef.set(doc.data());
    }
  }
  async function syncData(target, data) {
    const existing = await loadFrom(target, true);
    await applyTo(target, ops(existing, data));
  }
  async function syncSnapshot(source, target, data) {
    await syncData(target, data);
    await copyMedia(source, target);
  }
  async function withStoreLock(f, work) {
    const ref = f.collection('_sp_system').doc('replication-lock'), owner = randomUUID();
    for (let attempt = 0; ; attempt++) {
      try {
        await f.runTransaction(async tx => {
          const snap = await tx.get(ref), lock = snap.data() || {};
          if (lock.expiresAt > Date.now()) throw Object.assign(new Error('Penulisan sedang diproses.'), { lockBusy: true });
          tx.set(ref, { owner, expiresAt: Date.now() + 120_000 });
        });
        break;
      } catch (error) {
        if (error.lockBusy && attempt < 19) {
          await new Promise(resolve => setTimeout(resolve, 25));
          continue;
        }
        throw Object.assign(new Error(error.message || 'Gagal mengunci penulisan Firestore.', { cause: error }), { code: error.code, lockAcquisition: true });
      }
    }
    try { return await work(); }
    finally {
      try {
        await f.runTransaction(async tx => {
          const snap = await tx.get(ref);
          if (snap.data()?.owner === owner) tx.delete(ref);
        });
      } catch (error) { console.error('[firestore lock release]', error); }
    }
  }
  const activeChanged = Symbol('active store changed');
  async function withActiveLock(work) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const role = active, f = role === 'primary' ? await primaryConn() : await fallbackConn();
      try {
        return await withStoreLock(f, async () => {
          await refreshActive(true);
          if (active !== role) throw activeChanged;
          return work({ role, fs: f });
        });
      } catch (error) {
        if (error === activeChanged) continue;
        if (error.lockAcquisition && isFirestoreQuotaError(error.cause) && mirrorReady) {
          await setActive(role === 'primary' ? 'fallback' : 'primary', true);
          continue;
        }
        throw error.cause || error;
      }
    }
    throw new Error('Penyimpanan baru saja beralih. Coba lagi sebentar.');
  }
  async function setListener(target) {
    if (!onCol || listeningTo === target) return;
    unsubs.forEach(unsub => unsub());
    unsubs = [];
    const f = target === 'fallback' ? await fallbackConn() : await primaryConn();
    listeningTo = target;
    for (const col of Object.keys(ARRAYS)) {
      unsubs.push(f.collection(col).onSnapshot(
        s => { if (active === target) onCol(col, sortItems(col, s.docs.map(x => x.data())).map(strip)); },
        e => console.error('[firestore]', col, e.message)
      ));
    }
  }
  async function setActive(target, persist = false) {
    if (persist) await writeMode({ active: target, mirrorReady });
    active = target;
    await setListener(target);
  }
  async function refreshActive(force = false) {
    if (!getFallback || (!force && Date.now() - lastModeCheck < 5000)) return;
    lastModeCheck = Date.now();
    try {
      const state = await readMode();
      mirrorReady = !!state.mirrorReady;
      if (state.active && state.active !== active) await setActive(state.active);
    } catch (e) {
      if (active === 'fallback') throw e;
      console.error('[firestore mode]', e);
    }
  }
  async function ensureMirror(source, data) {
    if (!getFallback) { mirrorReady = true; return; }
    const state = await readMode();
    mirrorReady = !!state.mirrorReady;
    if (state.active === 'fallback') { await setActive('fallback'); return; }
    if (mirrorReady) return;
    await syncSnapshot(source, await fallbackConn(), data);
    mirrorReady = true;
    await writeMode({ active: 'primary', mirrorReady: true, syncedAt: Date.now() });
  }
  async function syncFromActive(data) {
    if (!getFallback) { mirrorReady = true; return; }
    const source = active === 'primary' ? await primaryConn() : await fallbackConn();
    const target = active === 'primary' ? await fallbackConn() : await primaryConn();
    await syncSnapshot(source, target, data);
    mirrorReady = true;
    await writeMode({ active, mirrorReady: true, syncedAt: Date.now() });
  }
  async function activateFallback() {
    if (!getFallback || !mirrorReady) throw new Error('Cadangan Firestore belum siap disinkronkan.');
    await setActive('fallback', true);
  }
  async function activatePrimary() {
    if (!getFallback || !mirrorReady) throw new Error('Firestore utama belum siap disinkronkan.');
    await setActive('primary', true);
  }
  async function load() {
    await refreshActive(true);
    if (active === 'fallback') {
      const f = await fallbackConn();
      try {
        const data = await loadFrom(f);
        if (data && !mirrorReady) {
          try { await syncFromActive(data); }
          catch (e) { console.error('[firestore mirror]', e); }
        }
        return data;
      } catch (e) {
        if (!isFirestoreQuotaError(e) || !mirrorReady) throw e;
        await activatePrimary();
        return loadFrom(await primaryConn());
      }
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
      const state = await readMode();
      mirrorReady = !!state.mirrorReady;
      if (state.active === 'fallback') await setActive('fallback');
      else if (mirrorReady) await activateFallback();
      else throw new Error('Firestore utama sedang penuh dan data cadangan belum siap. Coba lagi setelah kuota utama pulih.');
      return loadFrom(await fallbackConn());
    }
  }
  async function saveAll(data) {
    const list = ops(null, data);
    return withActiveLock(async ({ role, fs: current }) => {
      if (await loadFrom(current)) throw new Error('Data sudah tersedia. Muat ulang aplikasi untuk mengambil data terbaru.');
      if (!getFallback) return applyTo(current, list);
      const other = role === 'primary' ? await fallbackConn() : await primaryConn();
      try { await applyTo(current, list); }
      catch (e) {
        let currentRestored = false, otherRestored = false;
        try { await syncData(current, emptyData()); currentRestored = true; }
        catch (rollbackError) { console.error('[firestore seed rollback]', rollbackError); }
        try { await syncData(other, emptyData()); otherRestored = true; }
        catch (rollbackError) { console.error('[firestore seed rollback]', rollbackError); }
        mirrorReady = currentRestored && otherRestored;
        if (isFirestoreQuotaError(e) && mirrorReady) await setActive(role === 'primary' ? 'fallback' : 'primary', true);
        else if (!mirrorReady) {
          try { await writeMode({ active: role, mirrorReady: false }); }
          catch (stateError) { console.error('[firestore mode write]', stateError); }
        }
        throw e;
      }
      try {
        await applyTo(other, list);
        await copyMedia(current, other);
        mirrorReady = true;
        await writeMode({ active: role, mirrorReady: true, syncedAt: Date.now() });
        return list.length;
      } catch (e) {
        let currentRestored = false, otherRestored = false;
        try { await syncData(current, emptyData()); currentRestored = true; }
        catch (rollbackError) { console.error('[firestore seed rollback]', rollbackError); }
        try { await syncData(other, emptyData()); otherRestored = true; }
        catch (rollbackError) { console.error('[firestore seed rollback]', rollbackError); }
        mirrorReady = currentRestored && otherRestored;
        try { await writeMode({ active: role, mirrorReady }); }
        catch (stateError) { console.error('[firestore mode write]', stateError); }
        throw e;
      }
    });
  }
  async function commit(before, after) {
    const list = ops(before, after);
    if (!list.length) return 0;
    return withActiveLock(async ({ role: activeRole, fs: activeFs }) => {
      if (!getFallback) return applyTo(activeFs, list);
      const replicaRole = activeRole === 'primary' ? 'fallback' : 'primary';
      const replicaFs = replicaRole === 'primary' ? await primaryConn() : await fallbackConn();
      if (!mirrorReady) {
        try { await syncSnapshot(activeFs, replicaFs, before); }
        catch {
          throw new Error('Data dua Firestore belum sinkron. Perubahan ditahan dulu supaya datanya tidak beda.');
        }
        mirrorReady = true;
        await writeMode({ active: activeRole, mirrorReady: true, syncedAt: Date.now() });
      }
      try { await applyTo(activeFs, list); }
      catch (e) {
        let restored = false;
        try { await syncData(activeFs, before); restored = true; }
        catch (rollbackError) { console.error('[firestore rollback]', rollbackError); }
        mirrorReady = restored;
        if (isFirestoreQuotaError(e)) await setActive(replicaRole, true);
        else if (!restored) {
          try { await writeMode({ active: activeRole, mirrorReady: false }); }
          catch (stateError) { console.error('[firestore mode write]', stateError); }
        }
        throw e;
      }
      try {
        await applyTo(replicaFs, list);
        return list.length;
      } catch (e) {
        let activeRestored = false, replicaRestored = false;
        try { await syncData(activeFs, before); activeRestored = true; }
        catch (rollbackError) { console.error('[firestore rollback]', activeRole, rollbackError); }
        try { await syncData(replicaFs, before); replicaRestored = true; }
        catch (rollbackError) { console.error('[firestore rollback]', replicaRole, rollbackError); }
        mirrorReady = activeRestored && replicaRestored;
        if (!activeRestored && replicaRestored) {
          active = replicaRole;
          await setListener(active);
        }
        try { await writeMode({ active, mirrorReady }); }
        catch (stateError) { console.error('[firestore mode write]', stateError); }
        throw new Error('Perubahan belum disimpan karena Firestore 1 dan 2 tidak bisa disinkronkan. Coba lagi sebentar.');
      }
    });
  }
  return {
    kind: 'firestore', ops, load, saveAll, commit,
    withReplicationLock: withActiveLock,
    async poll() {
      const was = active;
      await refreshActive();
      if (was === active) return null;
      return loadFrom(active === 'fallback' ? await fallbackConn() : await primaryConn());
    },
    async subscribe(callback) { onCol = callback; await setListener(active); },
    async mediaTargets(write = false) {
      await refreshActive();
      if (write && getFallback && !mirrorReady) {
        const source = active === 'primary' ? await primaryConn() : await fallbackConn();
        const data = await loadFrom(source);
        if (data) {
          try { await syncFromActive(data); }
          catch (e) { console.error('[firestore mirror]', e); }
        }
        if (!mirrorReady) throw new Error('Dua Firestore belum sinkron. Upload ditahan dulu supaya datanya tidak beda.');
      }
      const current = active === 'primary'
        ? { role: 'primary', fs: await primaryConn(), active: true }
        : { role: 'fallback', fs: await fallbackConn(), active: true };
      if (!getFallback || !mirrorReady) return [current];
      const replica = active === 'primary'
        ? { role: 'fallback', fs: await fallbackConn(), active: false }
        : { role: 'primary', fs: await primaryConn(), active: false };
      return [current, replica];
    },
    activateFallback,
    activatePrimary,
    async markMirrorUnready() {
      mirrorReady = false;
      if (getFallback) await writeMode({ active, mirrorReady: false });
    }
  };
}
