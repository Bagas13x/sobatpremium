import 'server-only';
import { sanitize } from './sanitize';
import { isSafeLink } from './format';

// Skema koleksi yang bisa di-CRUD admin. Server hanya menerima field yang terdaftar.
export const COLLECTIONS = {
  products: { label: 'Produk', fields: { title: 'str:120!', category: 'str:40!', duration: 'str:30', price: 'num!', stock: 'num', voucherId: 'str:40', desc: 'str:1500!', features: 'str:3000', media: 'media', hero: 'bool', best: 'bool', hidden: 'bool' }, defaults: { sold: 0, hidden: false } },
  infos: { label: 'Informasi', fields: { title: 'str:120!', tag: 'str:30', size: 'enum:normal,lebar,tinggi', color: 'enum:c-blue,c-pink,c-yellow,c-cream', desc: 'str:3000!', media: 'media' } },
  news: { label: 'Sobat News', fields: { title: 'str:160!', tag: 'str:30', excerpt: 'str:400!', content: 'rich', media: 'media' } },
  logos: { label: 'Logo Komoditas', fields: { name: 'str:80!', link: 'link', media: 'media!' } },
  vouchers: { label: 'Voucher', fields: { code: 'code!', type: 'enum:percent,fixed', value: 'num!', min: 'num', quota: 'num', expires: 'date', productId: 'str:40', active: 'bool', showHome: 'bool' }, defaults: { used: 0, ownerId: '' } },
  badges: { label: 'Badge', fields: { name: 'str:60!', label: 'str:18!', description: 'str:180!', taskDescription: 'str:400!', metric: 'enum:streak,spend,comments,orders,testimonials,manual', threshold: 'num!', unit: 'str:20', icon: 'enum:flame,crown,chat,medal,star', color: 'enum:#D9452B,#C58A13,#3A55C4,#16856B,#B4488A', media: 'media', active: 'bool' }, defaults: { active: true } },
  footerLinks: { label: 'Footer Link', fields: { group: 'str:30!', label: 'str:60!', url: 'link!' } },
  menu: { label: 'Menu Navigasi', fields: { label: 'str:30!', link: 'link', children: 'children' } }
};
const isMediaSrc = src => typeof src === 'string' && /^(\/media\/|\/api\/media\/|https:\/\/)/.test(src) && src.length < 600;
export function cleanMedia(m) {
  if (!m || !['image', 'video'].includes(m.type) || !isMediaSrc(m.src)) return null;
  const media = { type: m.type, src: m.src };
  if (m.type === 'image') {
    const photos = [...new Set([m.src, ...(Array.isArray(m.photos) ? m.photos : [])].filter(isMediaSrc))].slice(0, 2);
    if (photos.length > 1) media.photos = photos;
  }
  return media;
}

export function clean(col, input, isNew) {
  const C = COLLECTIONS[col]; if (!C) throw new Error('Koleksi tidak dikenal');
  const out = {};
  for (const [k, spec] of Object.entries(C.fields)) {
    if (!(k in input) && !isNew) continue;
    const req = spec.endsWith('!'), [type, arg] = spec.replace('!', '').split(':');
    let v = input[k];
    if (type === 'str') v = String(v ?? '').trim().slice(0, +arg || 200);
    else if (type === 'num') v = Math.max(0, Math.min(1e9, Math.round(Number(v) || 0)));
    else if (type === 'bool') v = !!v;
    else if (type === 'enum') { const ok = arg.split(','); v = ok.includes(v) ? v : ok[0]; }
    else if (type === 'rich') v = sanitize(v);
    else if (type === 'media') v = cleanMedia(v);
    else if (type === 'date') v = /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '';
    else if (type === 'code') v = String(v || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
    else if (type === 'link') { v = String(v || '').trim().slice(0, 300); if (v && !isSafeLink(v)) throw new Error(`Link "${v}" harus diawali / atau https://`); }
    else if (type === 'children') v = (Array.isArray(v) ? v : []).slice(0, 15).map(c => ({ id: String(c.id || Math.random().toString(36).slice(2, 10)), label: String(c.label || '').trim().slice(0, 40), link: String(c.link || '/').trim().slice(0, 300) })).filter(c => c.label).map(c => { if (!isSafeLink(c.link)) throw new Error(`Link submenu "${c.label}" harus diawali / atau https://`); return c; });
    if (req && (v === '' || v === null || v === undefined || (type === 'num' && !v && k === 'price'))) throw new Error(`Kolom ${k} wajib diisi`);
    out[k] = v;
  }
  return out;
}
