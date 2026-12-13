// Pemetaan data aplikasi <-> koleksi Firestore.
// Koleksi array: dokumen per item (id = item.id). Urutan dipulihkan dengan aturan sort di bawah.
export const ARRAYS = {
  products: { sort: 'createdAt:desc' }, infos: { ordered: true, sort: 'createdAt:desc' }, news: { sort: 'createdAt:desc' },
  logos: { ordered: true }, footerLinks: { ordered: true }, menu: { ordered: true }, avatarCatalog: { ordered: true }, badges: { ordered: true }, badgeClaims: { sort: 'createdAt:desc' },
  vouchers: { sort: 'createdAt:desc' }, users: { sort: 'createdAt:asc' }, orders: { sort: 'createdAt:desc' },
  testimonials: { sort: 'createdAt:desc' }, comments: { sort: 'at:asc' }, activity: { sort: 'at:desc' }, notifLog: { sort: 'at:desc' }
};
// Objek map: { key: value } -> dokumen per key
export const MAPS = { demoTx: 'payments', autoStocks: 'auto_stocks' };
// Dokumen tunggal di koleksi site/private
export const SINGLES = { home: ['site', 'home'], settings: ['site', 'settings'], privacy: ['site', 'privacy'], flags: ['site', 'flags'], v: ['site', 'meta'], secret: ['private', 'secret'] };

export function sortItems(col, items) {
  const s = ARRAYS[col];
  if (s.ordered && (!s.sort || items.some(x => x._o !== undefined))) return items.sort((a, b) => (a._o ?? 0) - (b._o ?? 0));
  const [k, dir] = s.sort.split(':');
  return items.sort((a, b) => ((a[k] ?? 0) - (b[k] ?? 0)) * (dir === 'desc' ? -1 : 1) || String(a.id).localeCompare(String(b.id)));
}
// nilai disimpan sebagai { value } agar string/angka juga bisa jadi dokumen
export const wrap = v => ({ value: v ?? null });
export const unwrap = d => (d && 'value' in d ? d.value : undefined);
