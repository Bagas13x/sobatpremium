import 'server-only';
import path from 'node:path';
import { revalidateTag, unstable_cache } from 'next/cache';
import { hashPassword, seedData } from './seed';
import { localAdapter } from './store/local';
import { firestoreAdapter, firestoreEnabled, isFirestoreQuotaError } from './store/firestore';
import { getSupabaseClient, supabaseAdapter, supabaseConfigured, supabaseSelected, supabaseUnavailableData } from './store/supabase';

// Satu pintu akses data. Supabase menjadi utama bila dipilih; selain itu Firestore atau lokal.
// API: await db() untuk membaca, update(fn) untuk menulis.
export const UPLOAD_DIR = path.resolve(process.env.DATA_DIR || './data', 'uploads');
const G = globalThis.__spdb ||= { data: null, chain: Promise.resolve(), ready: null, adapter: null, readOnlyFallback: false, quotaReadOnly: false, supabaseUnavailable: false, lastFirestoreRefresh: 0 };
const adapter = () => (G.adapter ||= supabaseSelected() ? supabaseAdapter() : firestoreEnabled() ? firestoreAdapter() : localAdapter());
const onVercel = () => !!(process.env.VERCEL || process.env.VERCEL_ENV);
const remoteStoreSelected = () => supabaseSelected() || firestoreEnabled();
export const primaryStoreConfigured = () => supabaseSelected() ? supabaseConfigured() : firestoreEnabled();
const initialData = () => seedData({ includeDemo: !onVercel() });
function offlineFallbackData() {
  const supabaseMode = supabaseSelected();
  if (supabaseMode) return supabaseUnavailableData();
  const data = seedData({ includeDemo: true });
  data.users = [];
  data.orders = [];
  data.vouchers = [];
  data.comments = [];
  data.activity = [];
  data.notifLog = [];
  data.demoTx = {};
  data.home.popup.active = false;
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  if (remoteStoreSelected() && email && password) {
    data.users = [{
      id: 'offline-admin', username: 'Admin Sobat', email,
      pass: hashPassword(password), role: 'admin', sessionV: 0,
      avatar: '', createdAt: 0, streak: null
    }];
  }
  return data;
}
export function offlineData({ supabaseUnavailable = true } = {}) {
  G.readOnlyFallback = true;
  if (supabaseSelected()) G.supabaseUnavailable = supabaseUnavailable;
  G.data ||= migrate(offlineFallbackData());
  return G.data;
}
const FIRESTORE_CACHE_TAG = 'sobat-premium-firestore-snapshot';
const FIRESTORE_CACHE_TTL = 60;
const FIRESTORE_STARTUP_TIMEOUT = 2500;
const FIRESTORE_RENDER_TIMEOUT = 900;
const cachedFirestoreSnapshot = unstable_cache(async () => {
  let data;
  try { data = await adapter().load(); }
  catch (error) {
    if (!G.data) throw error;
    data = G.data;
    console.error('[db] Firestore gagal dibaca; snapshot terakhir dipakai untuk tampilan.', error);
    return { data, cachedAt: Date.now(), readOnlyFallback: true };
  }
  return { data, cachedAt: Date.now(), readOnlyFallback: false };
}, ['sobat-premium-firestore-snapshot-v1'], { revalidate: FIRESTORE_CACHE_TTL, tags: [FIRESTORE_CACHE_TAG] });
export const storeKind = () => adapter().kind;
function refreshFirestoreInBackground() {
  if (Date.now() - G.lastFirestoreRefresh < 15_000) return;
  G.lastFirestoreRefresh = Date.now();
  if (supabaseSelected()) {
    adapter().load().then(data => {
      if (!data) { G.supabaseUnavailable = true; return; }
      G.data = migrate(data);
      G.readOnlyFallback = false;
      G.supabaseUnavailable = false;
    }).catch(error => { G.supabaseUnavailable = true; console.error('[db] Refresh Supabase latar belakang gagal.', error); });
    return;
  }
  cachedFirestoreSnapshot().then(snapshot => {
    if (!snapshot.data || snapshot.readOnlyFallback) return;
    G.data = migrate(snapshot.data);
    G.readOnlyFallback = false;
    revalidateTag(FIRESTORE_CACHE_TAG);
  }).catch(error => console.error('[db] Refresh Firestore latar belakang gagal.', error));
}
export async function firestoreStatus() {
  if (supabaseSelected()) {
    let status = { connected: false, hasData: false };
    if (supabaseConfigured()) {
      try { status = await adapter().status(); }
      catch (error) { status.error = error.message; }
    }
    let projectId = null;
    try { if (process.env.SUPABASE_URL) projectId = new URL(process.env.SUPABASE_URL).host; } catch { }
    return [{
      role: 'primary', label: 'Supabase', configured: supabaseConfigured(),
      projectId, active: !!status.connected && !!status.hasData, status: !supabaseConfigured() ? 'belum_dikonfigurasi' : status.error ? 'perlu_diperiksa' : status.hasData ? 'aktif' : 'belum_ada_data',
      quotaUsage: null, resetAt: null, detail: status.error || null
    }];
  }
  return adapter().status?.() || ['primary', 'fallback', 'third'].map((role, index) => ({
    role, label: `Firebase ${index + 1}`, configured: false, projectId: null, active: false,
    status: 'belum_dikonfigurasi', quotaUsage: null, resetAt: null
  }));
}
export async function processFirestore() {
  if (supabaseSelected()) return { outcome: 'supabase', projects: await firestoreStatus() };
  const process = adapter().processFirebase;
  if (!process) return { outcome: 'local', projects: [] };
  return process();
}
export const isDatabaseReadOnly = () => G.readOnlyFallback || G.quotaReadOnly;
export const isSupabaseUnavailable = () => supabaseSelected() && G.supabaseUnavailable;
export function markDatabaseReadOnly() { G.quotaReadOnly = true; }
export async function mediaFirestoreTargets(write = false) {
  await ready();
  return adapter().mediaTargets?.(write) || [];
}
export async function activateFirestoreFallback() {
  await ready();
  return adapter().activateFallback?.();
}
export async function activateFirestorePrimary() {
  await ready();
  return adapter().activatePrimary?.();
}
export async function activateFirestoreStore(role) {
  await ready();
  return adapter().activateStore?.(role);
}
export async function markFirestoreQuota(role) {
  await ready();
  return adapter().markQuota?.(role);
}
export async function markFirestoreMirrorUnready() {
  await ready();
  return adapter().markMirrorUnready?.();
}
export async function withFirestoreReplicationLock(work) {
  await ready();
  const lock = adapter().withReplicationLock;
  return lock ? lock(work) : work();
}

function migrate(d) {
  const s = initialData();
  for (const k of Object.keys(s)) if (d[k] === undefined) d[k] = s[k];
  const legacyMedia = /^\/media\/((ytm|bili|spotify|canva|capcut|ytm_icon|ubsi|tokko)\.webp|hero-logo\.mp4)$/i;
  const replaceMedia = media => {
    if (!media) return;
    if (legacyMedia.test(media.src) || media.src === '/media/logo.webp') { media.type = 'image'; media.src = '/pwa-512.png'; }
  };
  for (const item of [...(d.products || []), ...(d.news || []), ...(d.infos || []), ...(d.logos || [])]) replaceMedia(item.media);
  replaceMedia(d.home?.popup?.media);
  for (const user of d.users || []) if (user.avatar === '/media/logo.webp') user.avatar = '/pwa-512.png';
  for (const item of [...(d.testimonials || []), ...(d.comments || [])]) if (item.avatar === '/media/logo.webp') item.avatar = '/pwa-512.png';
  if (!d.flags?.productMediaV3) {
    const productMedia = {
      'YouTube Music Aktivasi': 'ytm.webp', 'Bstation Sharing': 'bili.webp',
      'Spotify Premium Aktivasi': 'spotify.webp', 'Spotify Perpanjang': 'spotify.webp',
      'Canva Pro Invite': 'canva.webp', 'CapCut Pro': 'capcut.webp',
      'YouTube Music Family Slot': 'ytm_icon.webp'
    };
    for (const product of d.products || []) product.media = { type: 'image', src: productMedia[product.title] ? '/media/' + productMedia[product.title] : '/pwa-512.png' };
  }
  if (d.settings?.secret && !d.secret) { d.secret = d.settings.secret; }
  if (d.settings) delete d.settings.secret;
  d.settings = { ...s.settings, ...d.settings };
  d.avatarCatalog ||= [];
  d.badges = (d.badges || []).map(badge => ({ ...badge, label: badge.label || String(badge.name || 'BADGE').slice(0, 14).toUpperCase() }));
  d.badgeClaims ||= [];
  d.home = { ...s.home, ...d.home, popup: { ...s.home.popup, ...(d.home?.popup || {}) }, coin: { ...s.home.coin, ...(d.home?.coin || {}) } };
  d.home.paymentMarks = (d.home.paymentMarks || []).map(mark => ({ ...mark, width: Math.max(48, Math.min(220, Number(mark.width) || 132)) }));
  const defaultBankingMark = s.home.paymentMarks.find(mark => mark.id === 'banking-apps');
  if (defaultBankingMark && !d.home.paymentMarks.some(mark => mark.id === defaultBankingMark.id)) {
    const marks = [...(d.home.paymentMarks || [])];
    const emptyIndex = marks.findIndex(mark => !mark.name && !mark.media?.src);
    if (emptyIndex >= 0) marks[emptyIndex] = defaultBankingMark;
    else {
      const bankIndex = marks.findIndex(mark => /maybank/i.test(mark.name || ''));
      marks.splice(bankIndex >= 0 ? bankIndex + 1 : marks.length, 0, defaultBankingMark);
    }
    const maybank = marks.find(mark => /maybank/i.test(mark.name || ''));
    const banking = marks.find(mark => mark.id === defaultBankingMark.id);
    d.home.paymentMarks = maybank
      ? [maybank, banking, ...marks.filter(mark => mark !== maybank && mark !== banking)]
      : marks;
  }
  d.telegramLinks ||= {};
  d.flags ||= {};
  if (!d.flags.productMediaV3) d.flags.productMediaV3 = true;
  if (!d.flags.signatureV2) {
    d.settings.founder = 'Founder';
    d.settings.founderName = 'Raihaan Bagastiam Pratama';
    d.flags.signatureV2 = true;
  }
  // Sobat News dipindah menjadi submenu Informasi
  if (!d.flags.newsInInfo) {
    const info = d.menu.find(m => m.link === '/informasi' || /informasi/i.test(m.label));
    const news = d.menu.find(m => m.link === '/news' && !(m.children || []).length);
    if (info) {
      info.children ||= [];
      if (!info.children.some(c => c.link === '/news')) info.children.splice(Math.min(1, info.children.length), 0, { id: Math.random().toString(36).slice(2, 10), label: 'Sobat News', link: '/news' });
      if (news) d.menu = d.menu.filter(m => m !== news);
    }
    d.flags.newsInInfo = true;
  }
  return d;
}
export function ready() {
  return (G.ready ||= (async () => {
    const a = adapter();
    let d, snapshotCachedAt = Date.now();
    if (a.kind === 'firestore') {
      try {
        const snapshotPromise = cachedFirestoreSnapshot();
        let timeoutId;
        const snapshot = await Promise.race([
          snapshotPromise,
          new Promise(resolve => {
            timeoutId = setTimeout(() => resolve({
              data: offlineData(), cachedAt: Date.now(), readOnlyFallback: true, timedOut: true
            }), FIRESTORE_STARTUP_TIMEOUT);
          })
        ]);
        clearTimeout(timeoutId);
        d = snapshot.data;
        snapshotCachedAt = snapshot.cachedAt;
        G.readOnlyFallback = !!snapshot.readOnlyFallback;
        if (snapshot.timedOut) {
          G.lastFirestoreRefresh = Date.now();
          snapshotPromise.then(fresh => {
            if (!fresh.data || fresh.readOnlyFallback) return;
            G.data = migrate(fresh.data);
            G.readOnlyFallback = false;
            revalidateTag(FIRESTORE_CACHE_TAG);
          }).catch(error => console.error('[db] Refresh Firestore latar belakang gagal.', error));
        }
      } catch (error) {
        d = offlineData();
        G.readOnlyFallback = true;
        G.lastFirestoreRefresh = Date.now();
        console.error('[db] Firestore tidak tersedia; halaman memakai katalog sementara read-only.', error);
      }
    } else d = await a.load();
    if (!d) {
      if (a.kind === 'supabase' && process.env.SUPABASE_ALLOW_EMPTY_SEED !== '1') {
        throw new Error('Snapshot Supabase kosong. Jalankan migrasi atau izinkan seed eksplisit untuk instalasi baru.');
      }
      d = initialData();
      await a.saveAll(d);
      if (a.kind === 'firestore') revalidateTag(FIRESTORE_CACHE_TAG);
    }
    const before = structuredClone(d);
    G.data = migrate(d);
    if (a.kind === 'supabase') { G.readOnlyFallback = false; G.supabaseUnavailable = false; }
    if (!G.readOnlyFallback && JSON.stringify(before) !== JSON.stringify(G.data) && Date.now() - snapshotCachedAt <= FIRESTORE_CACHE_TTL * 1000) {
      try {
        await a.commit(before, G.data);
        if (a.kind === 'firestore') revalidateTag(FIRESTORE_CACHE_TAG);
      } catch (error) {
        console.error('[db] Migrasi data ditunda sampai Firestore bisa ditulis.', error);
      }
    }
    if (!onVercel() && !G.readOnlyFallback) await a.subscribe?.((col, items) => { if (G.data) G.data[col] = items; });
    console.log(`[db] siap · penyimpanan: ${a.kind}`);
  })().catch(error => {
    if (remoteStoreSelected()) {
      console.error('[db] Inisialisasi database gagal; memakai katalog read-only.', error);
      offlineData();
      return;
    }
    G.ready = null;
    throw error;
  }));
}
/** Snapshot data terbaru (jangan dimutasi langsung). */
export async function db({ fresh = false } = {}) {
  if (remoteStoreSelected() && !fresh && G.readOnlyFallback && G.data) {
    refreshFirestoreInBackground();
    return G.data;
  }
  if (remoteStoreSelected() && !fresh && !G.data) {
    let timeoutId;
    await Promise.race([
      ready(),
      new Promise(resolve => { timeoutId = setTimeout(resolve, FIRESTORE_RENDER_TIMEOUT); })
    ]);
    clearTimeout(timeoutId);
    if (!G.data) offlineData({ supabaseUnavailable: false });
    if (G.readOnlyFallback) {
      refreshFirestoreInBackground();
      return G.data;
    }
  } else await ready();
  const a = adapter();
  let latest;
  if (a.kind === 'firestore') {
    if (!fresh && G.readOnlyFallback) {
      refreshFirestoreInBackground();
      return G.data || offlineData();
    }
    try {
      if (fresh) {
        latest = await a.load();
        G.readOnlyFallback = false;
      }
      else {
        const snapshot = await cachedFirestoreSnapshot();
        latest = snapshot.data;
        G.readOnlyFallback = !!snapshot.readOnlyFallback;
      }
    } catch (error) {
      if (fresh || !G.data) throw error;
      G.readOnlyFallback = true;
      console.error('[db] Snapshot Firestore gagal diperbarui; memakai salinan terakhir di proses ini.', error);
    }
  } else if (a.kind === 'supabase') {
    try {
      latest = fresh ? await a.load() : await a.poll?.();
      G.supabaseUnavailable = false;
      if (latest) G.readOnlyFallback = false;
    } catch (error) {
      G.supabaseUnavailable = true;
      if (fresh || !G.data) throw error;
      G.readOnlyFallback = true;
      console.error('[db] Snapshot Supabase gagal diperbarui; memakai salinan terakhir di proses ini.', error);
    }
  } else latest = await a.poll?.();
  if (latest) G.data = migrate(latest);
  return G.data;
}
/** Mutasi atomik per proses: fn menerima salinan data. */
export function update(fn) {
  const run = G.chain.then(async () => {
    await ready();
    const a = adapter();
    for (let attempt = 0; attempt < 6; attempt++) {
      const latest = a.kind === 'firestore' || a.kind === 'supabase' ? await a.load() : await a.poll?.();
      if (latest) G.data = migrate(latest);
      const before = G.data, d = structuredClone(before);
      const out = await fn(d);
      try {
        await a.commit(before, d);
        G.data = d;
        G.quotaReadOnly = false;
        if (a.kind === 'firestore') {
          G.readOnlyFallback = false;
          revalidateTag(FIRESTORE_CACHE_TAG);
        }
        return out;
      } catch (error) {
        if (a.kind !== 'supabase' || !/Data Supabase berubah di proses lain/i.test(error.message) || attempt === 5) throw error;
        await new Promise(resolve => setTimeout(resolve, Math.min(20 * 2 ** attempt, 400) + Math.random() * 40));
      }
    }
  });
  G.chain = run.catch(error => { if (firestoreEnabled() && isFirestoreQuotaError(error)) G.quotaReadOnly = true; });
  return run;
}
export async function resetDb() {
  const s = initialData();
  await update(d => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, s); });
  G.data = migrate(G.data);
}
