const TYPES = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp'
};
const MAX_BYTES = 10 * 1024 * 1024;

function hasExpectedSignature(bytes, ext) {
  if (ext === 'jpg' || ext === 'jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8;
  if (ext === 'png') return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  if (ext === 'gif') return bytes.subarray(0, 4).toString() === 'GIF8';
  return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
}

export async function GET(_req, ctx) {
  const { filename } = await ctx.params;
  if (!/^[\w-]+\.(jpg|jpeg|png|gif|webp)$/i.test(filename)) return new Response('Not found', { status: 404 });
  const ext = filename.split('.').pop().toLowerCase();

  try {
    const upstream = await fetch(`https://files.catbox.moe/${filename}`, {
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { Accept: TYPES[ext] }
    });
    if (!upstream.ok || !upstream.body) return new Response('Image unavailable', { status: 404 });
    if (upstream.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== TYPES[ext]) {
      return new Response('Unsupported image type', { status: 415 });
    }
    const length = Number(upstream.headers.get('content-length'));
    if (length > MAX_BYTES) return new Response('Image too large', { status: 413 });

    const reader = upstream.body.getReader(), chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return new Response('Image too large', { status: 413 });
      }
      chunks.push(Buffer.from(value));
    }
    const image = Buffer.concat(chunks);
    if (!hasExpectedSignature(image, ext)) return new Response('Invalid image', { status: 415 });

    return new Response(image, {
      headers: {
        'Content-Type': TYPES[ext],
        'Content-Length': String(image.length),
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch {
    return new Response('Image unavailable', { status: 502 });
  }
}