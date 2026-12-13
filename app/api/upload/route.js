import crypto from 'node:crypto';
import { saveMedia } from '@/lib/media';
import { primaryStoreConfigured } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { ok, fail, handle } from '@/lib/api';
import { MAX_IMAGE_UPLOAD_BYTES, MAX_MEDIA_UPLOAD_BYTES } from '@/lib/media-config';
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm' };
export const POST = handle(async req => {
  const u = await requireUser();
  if ((process.env.VERCEL || process.env.VERCEL_ENV) && !primaryStoreConfigured()) return fail('Upload belum aktif: konfigurasi database utama belum dipasang di Vercel.', 503);
  const fd = await req.formData(); const f = fd.get('file');
  if (!f || typeof f === 'string') return fail('File tidak ditemukan');
  const ext = TYPES[f.type]; if (!ext) return fail('Format harus JPG, PNG, WEBP, GIF, MP4, atau WEBM');
  const isVid = f.type.startsWith('video');
  if (!isVid && (f.type !== 'image/webp' || f.size > MAX_IMAGE_UPLOAD_BYTES)) return fail('Foto wajib dikompres ke WEBP dan maksimal 512 KB.');
  if (isVid && u.role !== 'admin') return fail('Hanya admin yang bisa mengunggah video', 403);
  if (f.size > MAX_MEDIA_UPLOAD_BYTES) return fail('Ukuran maksimal foto dan video adalah 1 MB');
  const buf = Buffer.from(await f.arrayBuffer());
  // cek tanda tangan file (magic bytes) supaya tidak bisa menyamar
  const sig = buf.subarray(0, 12).toString('hex');
  const okSig = ext === 'jpg' ? sig.startsWith('ffd8') : ext === 'png' ? sig.startsWith('89504e47') : ext === 'gif' ? sig.startsWith('47494638') : ext === 'webp' ? sig.startsWith('52494646') && buf.subarray(8, 12).toString() === 'WEBP' : ext === 'webm' ? sig.startsWith('1a45dfa3') : buf.subarray(4, 8).toString() === 'ftyp';
  if (!okSig) return fail('Isi file tidak sesuai formatnya');
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  await saveMedia(name, buf, f.type, u.id);
  return ok({ type: isVid ? 'video' : 'image', src: `/api/media/${name}` });
});
