import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import { UPLOAD_DIR, mediaFirestoreTargets, activateFirestoreStore, markFirestoreQuota, markFirestoreMirrorUnready, markDatabaseReadOnly, withFirestoreReplicationLock } from './db';
import { firestoreEnabled, isFirestoreQuotaError } from './store/firestore';
import { getSupabaseClient, SUPABASE_MEDIA_BUCKET, supabaseSelected } from './store/supabase';
import { FIRESTORE_MEDIA_CHUNK as CHUNK } from './media-config';

// Media disimpan sebagai base64 yang dipecah per chunk di Firestore:
//   media/{name} -> { mime, size, chunks, owner, createdAt }
//   media/{name}/chunks/{i} -> { i, d }   (d = potongan base64 maks 800 KB)
// Saat dibaca, server menyatukan & mengubahnya kembali ke biner, menyimpan di cache memori,
// dan mengirim header cache immutable 1 tahun, jadi browser cukup mengunduh sekali.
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
async function deleteMedia(f, name) {
  const ref = f.collection('media').doc(name), chunks = await ref.collection('chunks').get();
  for (let i = 0; i < chunks.docs.length; i += 450) {
    const batch = f.batch();
    for (const chunk of chunks.docs.slice(i, i + 450)) batch.delete(chunk.ref);
    await batch.commit();
  }
  await ref.delete();
}
async function readMediaFrom(f, name) {
  const ref = f.collection('media').doc(name), meta = await ref.get();
  if (!meta.exists) return null;
  const { mime, chunks } = meta.data(), snap = await ref.collection('chunks').orderBy('i').get();
  if (snap.size !== chunks) return null;
  return { buf: Buffer.from(snap.docs.map(x => x.data().d).join(''), 'base64'), mime };
}
export async function saveMedia(name, buf, mime, owner) {
  if (supabaseSelected()) {
    const { error } = await getSupabaseClient().storage.from(SUPABASE_MEDIA_BUCKET).upload(name, buf, { contentType: mime, upsert: true });
    if (error) throw new Error(`Supabase Storage: ${error.message}`);
  } else if (firestoreEnabled()) {
    try {
      await withFirestoreReplicationLock(async () => {
        const targets = await mediaFirestoreTargets(true);
        for (const target of targets) {
          try { await writeMedia(target.fs, name, buf, mime, owner); }
          catch (e) {
            let rolledBack = true;
            for (const written of [...targets.slice(0, targets.indexOf(target)), target].reverse()) {
              try { await deleteMedia(written.fs, name); }
              catch (rollbackError) {
                rolledBack = false;
                console.error('[firestore media rollback]', written.role, rollbackError);
              }
            }
            if (target.active && isFirestoreQuotaError(e)) {
              try {
                await markFirestoreQuota(target.role);
                const next = targets.find(candidate => !candidate.active);
                if (next) await activateFirestoreStore(next.role);
              } catch (switchError) { console.error('[firestore failover]', switchError); }
            } else if (!rolledBack) {
              try { await markFirestoreMirrorUnready(); }
              catch (stateError) { console.error('[firestore mode write]', stateError); }
            }
            throw e;
          }
        }
      });
    } catch (error) {
      if (isFirestoreQuotaError(error)) markDatabaseReadOnly();
      throw error;
    }
  } else if (process.env.VERCEL || process.env.VERCEL_ENV) {
    throw new Error('Upload media di Vercel memerlukan konfigurasi database utama.');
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
  if (supabaseSelected()) {
    const { data, error } = await getSupabaseClient().storage.from(SUPABASE_MEDIA_BUCKET).download(name);
    if (error) {
      if (error.statusCode === '404' || /object not found/i.test(error.message || '')) return null;
      throw new Error(`Supabase Storage: ${error.message}`);
    }
    const result = { buf: Buffer.from(await data.arrayBuffer()), mime: data.type || mimeGuess };
    remember(name, result);
    return result;
  }
  if (!firestoreEnabled()) return null;
  const targets = await mediaFirestoreTargets();
  let lastError = null;
  for (const target of targets) {
    try {
      const v = await readMediaFrom(target.fs, name);
      if (v) { remember(name, v); return v; }
    } catch (e) {
      lastError = e;
      if (target.active && targets.length > 1 && isFirestoreQuotaError(e)) {
        await markFirestoreQuota(target.role);
        const next = targets.find(candidate => !candidate.active);
        if (next) await activateFirestoreStore(next.role);
      }
    }
  }
  if (lastError) throw lastError;
  return null;
}
