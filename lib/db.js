import 'server-only';
import path from 'node:path';
import { seedData } from './seed';
import { localAdapter } from './store/local';
import { firestoreAdapter, firestoreEnabled } from './store/firestore';

// Satu pintu akses data. Memakai Firestore bila FIREBASE_SERVICE_ACCOUNT diisi,
// selain itu file JSON lokal. API: await db() untuk membaca, update(fn) untuk menulis.
export const UPLOAD_DIR = path.resolve(process.env.DATA_DIR || './data', 'uploads');
const G = globalThis.__spdb ||= { data: null, chain: Promise.resolve(), ready: null, adapter: null };
const adapter = () => (G.adapter ||= firestoreEnabled() ? firestoreAdapter() : localAdapter());
const onVercel = () => !!(process.env.VERCEL || process.env.VERCEL_ENV);
const initialData = () => seedData({ includeDemo: !onVercel() });
export const storeKind = () => adapter().kind;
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
  const replaceMedia = media => { if (media && legacyMedia.test(media.src)) { media.type = 'image'; media.src = '/media/logo.webp'; } };
  for (const item of [...(d.products || []), ...(d.news || []), ...(d.infos || []), ...(d.logos || [])]) replaceMedia(item.media);
  replaceMedia(d.home?.popup?.media);
  if (!d.flags?.productMediaV3) {
    const productMedia = {
      'YouTube Music Aktivasi': 'ytm.webp', 'Bstation Sharing': 'bili.webp',
      'Spotify Premium Aktivasi': 'spotify.webp', 'Spotify Perpanjang': 'spotify.webp',
      'Canva Pro Invite': 'canva.webp', 'CapCut Pro': 'capcut.webp',
      'YouTube Music Family Slot': 'ytm_icon.webp'
    };
    for (const product of d.products || []) product.media = { type: 'image', src: '/media/' + (productMedia[product.title] || 'logo.webp') };
  }
  if (d.settings?.secret && !d.secret) { d.secret = d.settings.secret; }
  if (d.settings) delete d.settings.secret;
  d.settings = { ...s.settings, ...d.settings };
  d.home = { ...s.home, ...d.home, popup: { ...s.home.popup, ...(d.home?.popup || {}) }, coin: { ...s.home.coin, ...(d.home?.coin || {}) } };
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
    let d = await a.load();
    if (!d) { d = initialData(); await a.saveAll(d); }
    const before = structuredClone(d);
    G.data = migrate(d);
    if (JSON.stringify(before) !== JSON.stringify(G.data)) await a.commit(before, G.data);
    await a.subscribe?.((col, items) => { if (G.data) G.data[col] = items; });
    console.log(`[db] siap · penyimpanan: ${a.kind}`);
  })().catch(e => { G.ready = null; throw e; }));
}
/** Snapshot data terbaru (jangan dimutasi langsung). */
export async function db({ fresh = false } = {}) {
  await ready();
  const a = adapter();
  const latest = fresh && a.kind === 'firestore' ? await a.load() : await a.poll?.();
  if (latest) G.data = migrate(latest);
  return G.data;
}
/** Mutasi atomik per proses: fn menerima salinan data. */
export function update(fn) {
  const run = G.chain.then(async () => {
    await ready();
    const a = adapter();
    const latest = a.kind === 'firestore' ? await a.load() : await a.poll?.();
    if (latest) G.data = migrate(latest);
    const before = G.data, d = structuredClone(before);
    const out = await fn(d);
    await a.commit(before, d);
    G.data = d;
    return out;
  });
  G.chain = run.catch(() => {});
  return run;
}
export async function resetDb() {
  const s = initialData();
  await update(d => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, s); });
  G.data = migrate(G.data);
}
