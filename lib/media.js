import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import { UPLOAD_DIR, mediaFirestoreTargets, activateFirestoreFallback, markFirestoreMirrorUnready } from './db';
import { firestoreEnabled } from './store/firestore';

// Media disimpan sebagai base64 yang dipecah per chunk di Firestore:
//   media/{name} -> { mime, size, chunks, owner, createdAt }
//   media/{name}/chunks/{i} -> { i, d }   (d = potongan base64 maks 800 KB)
// Saat dibaca, server menyatukan & mengubahnya kembali ke biner, menyimpan di cache memori,
// dan mengirim header cache immutable 1 tahun, jadi browser cukup mengunduh sekali.
const CHUNK = 800_000;
const MAX_CACHE = 120 * 1048576;
const C = globalThis.__spMediaCache ||= { map: new Map(), bytes: 0 };
function remember(name, v) {
  C.map.set(name, v); C.bytes += v.buf.length;
  for (const [k, x] of C.map) { if (C.bytes <= MAX_CACHE) break; C.map.delete(k); C.bytes -= x.buf.length; }
}
async function writeMedia(f, name, buf, mime, owner) {
  const b64 = buf.toString('base64'), parts = Math.ceil(b64.length / CHUNK), ref = f.collection('media').doc(name);
  for (let s = 0; s < parts; s += 8) {
    const b = f.batch();
    for (let i = s; i < Math.min(parts, s + 8); i++) b.set(ref.collection('chunks').doc(String(i)), { i, d: b64.slice(i * CHUNK, (i + 1) * CHUNK) });
    await b.commit();
  }
  await ref.set({ mime, size: buf.length, chunks: parts, owner, createdAt: Date.now() });
}
async function readMediaFrom(f, name) {
  const ref = f.collection('media').doc(name), meta = await ref.get();
  if (!meta.exists) return null;
  const { mime, chunks } = meta.data(), snap = await ref.collection('chunks').orderBy('i').get();
  if (snap.size !== chunks) return null;
  return { buf: Buffer.from(snap.docs.map(x => x.data().d).join(''), 'base64'), mime };
}
export async function saveMedia(name, buf, mime, owner) {
  if (firestoreEnabled()) {
    const targets = await mediaFirestoreTargets(true);
    let saved = false, primaryError = null;
    for (const target of targets) {
      try { await writeMedia(target.fs, name, buf, mime, owner); saved = true; }
      catch (e) {
        if (target.role === 'fallback') {
          try { await markFirestoreMirrorUnready(); } catch (mirrorError) { console.error('[firestore mirror]', mirrorError); }
        } else {
          primaryError = e;
          if (targets.some(t => t.role === 'fallback') && saved) await activateFirestoreFallback();
        }
      }
    }
    if (!saved) throw primaryError || new Error('Foto gagal disimpan. Coba lagi, ya.');
  } else if (process.env.VERCEL || process.env.VERCEL_ENV) {
    throw new Error('Upload media di Vercel memerlukan konfigurasi Firebase Admin (FIREBASE_SERVICE_ACCOUNT).');
  } else {
    const target = path.join(UPLOAD_DIR, name);
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
    try { await fs.writeFile(target, buf); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await fs.mkdir(UPLOAD_DIR, { recursive: true });
      await fs.writeFile(target, buf);
    }
  }
  remember(name, { buf, mime });
}
export async function readMedia(name, mimeGuess) {
  const hit = C.map.get(name); if (hit) { C.map.delete(name); C.map.set(name, hit); return hit; }
  try { const buf = await fs.readFile(path.join(UPLOAD_DIR, name)); const v = { buf, mime: mimeGuess }; remember(name, v); return v; } catch { }
  if (!firestoreEnabled()) return null;
  const targets = await mediaFirestoreTargets();
  let lastError = null;
  for (const target of targets) {
    try {
      const v = await readMediaFrom(target.fs, name);
      if (v) { remember(name, v); return v; }
    } catch (e) {
      lastError = e;
      if (target.role === 'primary' && targets.some(t => t.role === 'fallback')) await activateFirestoreFallback();
    }
  }
  if (lastError) throw lastError;
  return null;
}
