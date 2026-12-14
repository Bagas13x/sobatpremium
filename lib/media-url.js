const CATBOX_ORIGIN = 'https://files.catbox.moe';

export function mediaDisplaySrc(src) {
  try {
    const url = new URL(src);
    if (url.origin !== CATBOX_ORIGIN || url.search || url.hash) return src;
    const match = url.pathname.match(/^\/([\w-]+\.(?:png|jpe?g|gif|webp))$/i);
    return match ? `/api/media/catbox/${match[1]}` : src;
  } catch {
    return src;
  }
}