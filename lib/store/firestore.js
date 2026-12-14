import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { ARRAYS, MAPS, SINGLES, sortItems, wrap, unwrap } from './spec.js';

// Adaptor Firestore (Firebase Admin SDK). Semua akses lewat server; rules menutup tulis dari browser.
const supabaseIsSelected = () => process.env.DATA_STORE !== 'local' &&
  (process.env.DATA_STORE === 'supabase' || !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY));
export function firestoreEnabled() {
  if (process.env.DATA_STORE === 'local' || supabaseIsSelected()) return false;
  return !!(process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_FILE || process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIRESTORE_EMULATOR_HOST);
}
export function fallbackFirestoreEnabled() {
  return process.env.DATA_STORE !== 'local' && !!(process.env.FIREBASE_SERVICE_ACCOUNT_FALLBACK || process.env.FIREBASE_SERVICE_ACCOUNT_FALLBACK_FILE);
}
export function thirdFirestoreEnabled() {
  return process.env.DATA_STORE !== 'local' && !!(process.env.FIREBASE_SERVICE_ACCOUNT_THIRD || process.env.FIREBASE_SERVICE_ACCOUNT_THIRD_FILE);
}
export function isFirestoreQuotaError(error) {
  const code = String(error?.code || '').toLowerCase();
  return code === '8' || code === 'resource-exhausted' || code === 'resource_exhausted' ||
    /resource[-_]exhausted|quota exceeded/i.test(String(error?.message || error));
}
export async function adminFirestore(target = 'primary') {
  const { initializeApp, getApps, cert, applicationDefault } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  const suffix = target === 'primary' ? '' : target === 'fallback' ? '_FALLBACK' : '_THIRD';
  const raw = String(process.env[`FIREBASE_SERVICE_ACCOUNT${suffix}`] || '').trim();
  const file = String(process.env[`FIREBASE_SERVICE_ACCOUNT${suffix}_FILE`] || '').trim();
  if (target !== 'primary' && !raw && !file) throw new Error(`Firestore ${target === 'third' ? 'ketiga' : 'cadangan'} belum dikonfigurasi.`);
  const credential = raw ? raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8') : file ? await readFile(file, 'utf8') : '';
  const sa = credential ? JSON.parse(credential) : null;
  const name = `sobat-premium-${target}`;
  let app = getApps().find(x => x.name === name);
  if (!app) {
    app = initializeApp({
      credential: sa ? cert(sa) : applicationDefault(),
      projectId: sa?.project_id || process.env[`FIREBASE_PROJECT_ID${suffix}`] || (target === 'primary' ? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID : undefined)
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

export function firestoreAdapter(
  getPrimary = adminFirestore,
  getFallback = fallbackFirestoreEnabled() ? () => adminFirestore('fallback') : null,
  getThird = thirdFirestoreEnabled() ? () => adminFirestore('third') : null
) {
  let primary, fallback, active = 'primary', mirrorReady = false, lastModeCheck = 0, lastModeChangedAt = 0;
  let onCol, listeningTo, unsubs = [];
  const quotaRoles = new Set();
  const syncedRoles = new Set();
  const nextQuotaProbeAt = new Map();
  const markQuotaRole = role => { quotaRoles.add(role); syncedRoles.delete(role); nextQuotaProbeAt.delete(role); };
  const primaryConn = async () => (primary ||= await getPrimary());
  const fallbackConn = async () => getFallback ? (fallback ||= await getFallback()) : null;
  let third;
  const thirdConn = async () => getThird ? (third ||= await getThird()) : null;
  const roles = () => ['primary', ...(getFallback ? ['fallback'] : []), ...(getThird ? ['third'] : [])];
  const connFor = role => role === 'primary' ? primaryConn() : role === 'fallback' ? fallbackConn() : thirdConn();
  const availableRoles = () => roles().filter(role => !quotaRoles.has(role));
  const alternateRoles = role => availableRoles().filter(candidate => candidate !== role);
  const replicasReady = () => availableRoles().length > 0 && availableRoles().every(role => syncedRoles.has(role));
  const stateRefFor = f => f.collection('_sp_system').doc('failover');
  const stores = async () => {
    return Promise.all(roles().map(async role => ({ role, fs: await connFor(role) })));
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
    lastModeChangedAt = Math.max(Date.now(), lastModeChangedAt + 1);
    const mode = { ...state, quotaRoles: [...quotaRoles], syncedRoles: [...syncedRoles], changedAt: lastModeChangedAt };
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
    for (let attempt = 0; attempt < 3; attempt++) {
      const role = active, f = await connFor(role);
      try {
        return await withStoreLock(f, async () => {
          await refreshActive(true);
          if (active !== role) throw activeChanged;
          return work({ role, fs: f });
        });
      } catch (error) {
        if (error === activeChanged) continue;
        if (error.lockAcquisition && isFirestoreQuotaError(error.cause)) {
          markQuotaRole(role);
          mirrorReady = replicasReady();
          const next = alternateRoles(role).find(candidate => syncedRoles.has(candidate));
          if (next) await setActive(next, true);
          else throw error.cause;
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
    const f = await connFor(target);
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
    if (roles().length < 2 || (!force && Date.now() - lastModeCheck < 5000)) return;
    lastModeCheck = Date.now();
    try {
        const state = await readMode();
        for (const role of state.syncedRoles || []) if (roles().includes(role)) syncedRoles.add(role);
        for (const role of state.quotaRoles || []) markQuotaRole(role);
        mirrorReady = replicasReady();
      const target = quotaRoles.has(active) ? availableRoles()[0] : state.active;
      if (target && !quotaRoles.has(target) && target !== active) await setActive(target);
    } catch (e) {
      if (active === 'fallback') throw e;
      console.error('[firestore mode]', e);
    }
  }
  async function ensureMirror(source, data) {
    if (availableRoles().length < 2) { syncedRoles.add(active); mirrorReady = true; return; }
    const state = await readMode();
    for (const role of state.syncedRoles || []) if (roles().includes(role)) syncedRoles.add(role);
    for (const role of state.quotaRoles || []) markQuotaRole(role);
      mirrorReady = replicasReady();
    if (state.active && !quotaRoles.has(state.active) && state.active !== active) { await setActive(state.active); return; }
    syncedRoles.add(active);
    for (const role of alternateRoles(active).filter(candidate => !syncedRoles.has(candidate))) {
      try {
        await syncSnapshot(source, await connFor(role), data);
        syncedRoles.add(role);
      } catch (error) {
        if (isFirestoreQuotaError(error)) markQuotaRole(role);
        throw error;
      }
    }
    mirrorReady = replicasReady();
    await writeMode({ active, mirrorReady, syncedAt: Date.now() });
  }
  async function syncFromActive(data) {
    if (availableRoles().length < 2) { syncedRoles.add(active); mirrorReady = true; return; }
    const source = await connFor(active);
    for (const role of alternateRoles(active)) {
      try {
        await syncSnapshot(source, await connFor(role), data);
        syncedRoles.add(role);
      } catch (error) {
        if (isFirestoreQuotaError(error)) markQuotaRole(role);
        throw error;
      }
    }
    syncedRoles.add(active);
    mirrorReady = replicasReady();
    await writeMode({ active, mirrorReady, syncedAt: Date.now() });
  }
  async function activateStore(role) {
    if (!availableRoles().includes(role)) throw new Error('Firestore tujuan belum siap disinkronkan.');
    await setActive(role, true);
  }
  async function markQuota(role) {
    if (!roles().includes(role)) return;
    markQuotaRole(role);
    mirrorReady = replicasReady();
    await writeMode({ active, mirrorReady });
  }
  const activateFallback = () => activateStore('fallback');
  const activatePrimary = () => activateStore('primary');
  async function probeQuotaStores(source, data) {
    let recovered = false;
    for (const role of [...quotaRoles]) {
      if ((nextQuotaProbeAt.get(role) || 0) > Date.now()) continue;
      nextQuotaProbeAt.set(role, Date.now() + 5 * 60_000);
      try {
        await syncSnapshot(source, await connFor(role), data);
        quotaRoles.delete(role);
        syncedRoles.add(role);
        recovered = true;
      } catch (error) {
        if (!isFirestoreQuotaError(error)) console.error('[firestore recovery probe]', role, error);
      }
    }
    mirrorReady = replicasReady();
    if (recovered) {
      if (quotaRoles.has(active)) await setActive(availableRoles()[0], true);
      else await writeMode({ active, mirrorReady, syncedAt: Date.now() });
    }
  }
  async function load() {
    await refreshActive(true);
    const first = active;
    for (const role of [first, ...alternateRoles(first)]) {
      if (role !== first && !mirrorReady) break;
      try {
        const f = await connFor(role), data = await loadFrom(f);
        if (role !== active) await setActive(role, true);
        if (data && availableRoles().length > 1 && !mirrorReady) {
          try { await ensureMirror(f, data); }
          catch (error) { mirrorReady = false; console.error('[firestore mirror]', error); }
        }
        if (data && quotaRoles.size) await probeQuotaStores(f, data);
        return data;
      } catch (error) {
        if (!isFirestoreQuotaError(error)) throw error;
        markQuotaRole(role);
        mirrorReady = replicasReady();
        if (!mirrorReady) throw error;
        console.error('[firestore quota]', role, error);
      }
    }
    throw new Error('Semua Firestore yang tersinkron sedang mencapai kuota. Data belum diubah.');
  }
  async function saveAll(data) {
    const list = ops(null, data);
    return withActiveLock(async ({ role, fs: current }) => {
      if (await loadFrom(current)) throw new Error('Data sudah tersedia. Muat ulang aplikasi untuk mengambil data terbaru.');
      const replicas = await Promise.all(alternateRoles(role).map(async targetRole => ({ role: targetRole, fs: await connFor(targetRole) })));
      if (!replicas.length) return applyTo(current, list);
      try {
        await applyTo(current, list);
        syncedRoles.add(role);
        for (const replica of replicas) {
          await applyTo(replica.fs, list);
          await copyMedia(current, replica.fs);
          syncedRoles.add(replica.role);
        }
        mirrorReady = replicasReady();
        await writeMode({ active: role, mirrorReady, syncedAt: Date.now() });
        return list.length;
      } catch (error) {
        if (isFirestoreQuotaError(error)) {
          const failed = [role, ...replicas.map(replica => replica.role)].find(candidate => !syncedRoles.has(candidate));
          if (failed) markQuotaRole(failed);
        }
        let restored = true;
        for (const store of [{ role, fs: current }, ...replicas]) {
          try { await syncData(store.fs, emptyData()); }
          catch (rollbackError) { restored = false; console.error('[firestore seed rollback]', store.role, rollbackError); }
        }
        mirrorReady = restored && replicasReady();
        if (isFirestoreQuotaError(error) && restored) {
          const next = replicas.find(replica => replica.role !== 'third') || replicas[0];
          if (next) await setActive(next.role, true);
        } else if (!restored) {
          try { await writeMode({ active: role, mirrorReady: false }); }
          catch (stateError) { console.error('[firestore mode write]', stateError); }
        }
        throw error;
      }
    });
  }
  async function commit(before, after) {
    const list = ops(before, after);
    if (!list.length) return 0;
    return withActiveLock(async ({ role: activeRole, fs: activeFs }) => {
      const replicas = await Promise.all(alternateRoles(activeRole).map(async replicaRole => ({ role: replicaRole, fs: await connFor(replicaRole) })));
      if (!replicas.length) return applyTo(activeFs, list);
      if (!replicasReady()) {
        syncedRoles.add(activeRole);
        try {
          for (const replica of replicas.filter(store => !syncedRoles.has(store.role))) {
            await syncSnapshot(activeFs, replica.fs, before);
            syncedRoles.add(replica.role);
          }
        } catch (error) {
          if (isFirestoreQuotaError(error)) {
            const failed = replicas.find(store => !syncedRoles.has(store.role));
            if (failed) markQuotaRole(failed.role);
          }
          throw new Error('Data replika Firestore belum sinkron. Perubahan ditahan dulu supaya datanya tidak beda.');
        }
        mirrorReady = replicasReady();
        await writeMode({ active: activeRole, mirrorReady, syncedAt: Date.now() });
      }
      try { await applyTo(activeFs, list); }
      catch (e) {
        let restored = false;
        try { await syncData(activeFs, before); restored = true; }
        catch (rollbackError) { console.error('[firestore rollback]', rollbackError); }
        if (isFirestoreQuotaError(e)) {
          markQuotaRole(activeRole);
          mirrorReady = replicasReady();
          const next = alternateRoles(activeRole).find(candidate => syncedRoles.has(candidate));
          if (next) {
            await setActive(next, true);
            throw activeChanged;
          }
        }
        mirrorReady = restored && replicasReady();
        if (!restored) {
          try { await writeMode({ active: activeRole, mirrorReady: false }); }
          catch (stateError) { console.error('[firestore mode write]', stateError); }
        }
        throw e;
      }
      let failedRole = null;
      try {
        for (const replica of replicas) {
          failedRole = replica.role;
          await applyTo(replica.fs, list);
          syncedRoles.add(replica.role);
        }
        syncedRoles.add(activeRole);
        mirrorReady = replicasReady();
        return list.length;
      } catch (error) {
        if (isFirestoreQuotaError(error) && failedRole) markQuotaRole(failedRole);
        let restored = true;
        const healthyStores = [{ role: activeRole, fs: activeFs }, ...replicas.filter(replica => !quotaRoles.has(replica.role))];
        for (const store of healthyStores) {
          try { await syncData(store.fs, before); }
          catch (rollbackError) { restored = false; console.error('[firestore rollback]', store.role, rollbackError); }
        }
        mirrorReady = restored && replicasReady();
        if (isFirestoreQuotaError(error) && failedRole && restored) {
          let retryRole = activeRole;
          try {
            await applyTo(activeFs, list);
            syncedRoles.add(activeRole);
            for (const replica of healthyStores.filter(store => store.role !== activeRole)) {
              retryRole = replica.role;
              await applyTo(replica.fs, list);
              syncedRoles.add(replica.role);
            }
            mirrorReady = replicasReady();
            await writeMode({ active: activeRole, mirrorReady });
            return list.length;
          } catch (retryError) {
            if (isFirestoreQuotaError(retryError)) markQuotaRole(retryRole);
            let retryRestored = true;
            const retryStores = [{ role: activeRole, fs: activeFs }, ...healthyStores.filter(store => store.role !== activeRole)];
            for (const store of retryStores.filter(item => !quotaRoles.has(item.role))) {
              try { await syncData(store.fs, before); }
              catch (rollbackError) { retryRestored = false; console.error('[firestore retry rollback]', store.role, rollbackError); }
            }
            mirrorReady = retryRestored && replicasReady();
          }
        }
        try { await writeMode({ active: activeRole, mirrorReady }); }
        catch (stateError) { console.error('[firestore mode write]', stateError); }
        throw new Error('Perubahan belum disimpan karena Firestore 1 dan 2 tidak bisa disinkronkan. Coba lagi sebentar.');
      }
    });
  }
  async function processFirebase() {
    await refreshActive(true);
    let source = await primaryConn(), data;
    try { data = await loadFrom(source); }
    catch (error) {
      if (!isFirestoreQuotaError(error)) throw error;
      markQuotaRole('primary');
      mirrorReady = replicasReady();
      const next = alternateRoles('primary').find(role => syncedRoles.has(role));
      if (next) await setActive(next, true);
      else {
        try { await writeMode({ active, mirrorReady }); }
        catch (stateError) { console.error('[firestore process mode]', stateError); }
      }
      return { outcome: next ? 'primary-quota' : 'blocked', projects: status() };
    }
    if (!data) return { outcome: 'source-empty', projects: status() };

    quotaRoles.delete('primary');
    nextQuotaProbeAt.delete('primary');
    syncedRoles.add('primary');
    const failures = [];
    for (const role of roles().filter(candidate => candidate !== 'primary')) {
      syncedRoles.delete(role);
      try {
        await syncSnapshot(source, await connFor(role), data);
        quotaRoles.delete(role);
        nextQuotaProbeAt.delete(role);
        syncedRoles.add(role);
      } catch (error) {
        if (isFirestoreQuotaError(error)) markQuotaRole(role);
        else failures.push(role);
        console.error('[firestore process sync]', role, error);
      }
    }
    mirrorReady = replicasReady();
    if (!quotaRoles.has('primary')) await setActive('primary', true);
    else {
      const next = alternateRoles('primary').find(role => syncedRoles.has(role));
      if (next) await setActive(next, true);
    }
    try { await writeMode({ active, mirrorReady, syncedAt: Date.now() }); }
    catch (error) { console.error('[firestore process mode]', error); }
    return { outcome: failures.length || quotaRoles.size ? 'partial' : 'synced', projects: status() };
  }
  function status() {
    return [
      ['primary', '', 'Firebase 1'],
      ['fallback', '_FALLBACK', 'Firebase 2'],
      ['third', '_THIRD', 'Firebase 3']
    ].map(([role, suffix, label]) => {
      const raw = String(process.env[`FIREBASE_SERVICE_ACCOUNT${suffix}`] || '').trim();
      let projectId = process.env[`FIREBASE_PROJECT_ID${suffix}`] || (role === 'primary' ? process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID : '');
      if (raw) {
        try { projectId ||= JSON.parse(raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8')).project_id || ''; }
        catch { }
      }
      const configured = roles().includes(role);
      return {
        role, label, configured, projectId: projectId || null, active: active === role,
        status: !configured ? 'belum_dikonfigurasi' : quotaRoles.has(role) ? 'kuota_terdeteksi' : !syncedRoles.has(role) ? 'perlu_sinkronisasi' : active === role ? 'aktif' : 'replika',
        quotaUsage: null, resetAt: null
      };
    });
  }
  return {
    kind: 'firestore', ops, load, saveAll, commit, status, processFirebase,
    withReplicationLock: withActiveLock,
    async poll() {
      const was = active;
      await refreshActive();
      if (was === active) return null;
      return loadFrom(await connFor(active));
    },
    async subscribe(callback) { onCol = callback; await setListener(active); },
    async mediaTargets(write = false) {
      await refreshActive();
      if (write && availableRoles().length > 1 && !mirrorReady) {
        const source = await connFor(active);
        const data = await loadFrom(source);
        if (data) {
          try { await syncFromActive(data); }
          catch (e) { console.error('[firestore mirror]', e); }
        }
        if (!mirrorReady) throw new Error('Replika Firestore belum sinkron. Upload ditahan dulu supaya datanya tidak beda.');
      }
      const current = { role: active, fs: await connFor(active), active: true };
      if (availableRoles().length < 2 || !mirrorReady) return [current];
      const replicas = await Promise.all(alternateRoles(active).map(async role => ({ role, fs: await connFor(role), active: false })));
      return [current, ...replicas];
    },
    activateFallback,
    activatePrimary,
    activateStore,
    markQuota,
    async markMirrorUnready() {
      mirrorReady = false;
      if (roles().length > 1) await writeMode({ active, mirrorReady: false });
    }
  };
}
