// Sanitasi rich text berbasis allowlist: tag yang diizinkan dipertahankan tanpa atribut,
// kecuali class ukuran teks pada <span>. Semua tag lain dibuang.
const OK = new Set(['p', 'br', 'b', 'strong', 'i', 'em', 'u', 'h2', 'h3', 'blockquote', 'ul', 'ol', 'li', 'span']);
export function sanitize(html) {
  let s = String(html || '').slice(0, 20000);
  s = s.replace(/<(script|style|iframe|object|embed|svg|math|template|noscript)[\s\S]*?<\/\1\s*>/gi, '');
  s = s.replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<(\/?)([a-zA-Z0-9]+)([^>]*)>/g, (m, slash, tag, attrs) => {
    tag = tag.toLowerCase();
    if (tag === 'div') tag = 'p';
    if (tag === 'font') {
      if (slash) return '</span>';
      const sz = +(/size\s*=\s*["']?(\d)/i.exec(attrs) || [])[1];
      return `<span class="${sz && sz <= 2 ? 't-sm' : sz >= 5 ? 't-lg' : 't-md'}">`;
    }
    if (tag === 'img') {
      if (slash) return '';
      const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1];
      const classValue = /\bclass\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] || '';
      const radius = classValue.split(/\s+/).find(value => /^r(0|8|16|24|50)$/.test(value));
      return src && /^\/api\/media\/[\w-]+\.(jpg|jpeg|png|webp|gif)$/i.test(src) && classValue.split(/\s+/).includes('policy-photo')
        ? `<img src="${src}" class="policy-photo ${radius || 'r16'}" alt="">`
        : '';
    }
    if (!OK.has(tag)) return '';
    if (tag === 'span' && !slash) { const c = /class\s*=\s*["']?(t-sm|t-lg|t-md)/i.exec(attrs); return `<span class="${c ? c[1] : 't-md'}">`; }
    return `<${slash}${tag}>`;
  });
  s = s.replace(/<(?![/a-z])/gi, '&lt;');
  return s.trim();
}
