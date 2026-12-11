import { readMedia } from '@/lib/media';
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm' };
// Menyajikan media (lokal atau base64 Firestore) dengan cache immutable + dukungan Range untuk video.
export async function GET(req, ctx) {
  const { name } = await ctx.params;
  if (!/^[\w-]+\.(jpg|png|webp|gif|mp4|webm)$/.test(name)) return new Response('Not found', { status: 404 });
  const etag = `"${name}"`;
  if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers: { ETag: etag } });
  const m = await readMedia(name, MIME[name.split('.').pop()]);
  if (!m) return new Response('Not found', { status: 404 });
  const { buf } = m, type = m.mime || MIME[name.split('.').pop()], range = req.headers.get('range');
  const base = { 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable', 'Accept-Ranges': 'bytes', ETag: etag };
  if (range && type.startsWith('video')) {
    const [s, e] = range.replace('bytes=', '').split('-'); const start = +s || 0, end = e ? Math.min(+e, buf.length - 1) : buf.length - 1;
    return new Response(buf.subarray(start, end + 1), { status: 206, headers: { ...base, 'Content-Range': `bytes ${start}-${end}/${buf.length}`, 'Content-Length': String(end - start + 1) } });
  }
  return new Response(buf, { headers: { ...base, 'Content-Length': String(buf.length) } });
}
