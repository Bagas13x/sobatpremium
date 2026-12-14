import { getUserBadges } from '@/lib/badges';

// Bentuk data yang aman dikirim ke komponen client.
export function pubT(d, t) {
  const usr = d.users.find(x => x.id === t.userId), p = d.products.find(x => x.id === t.productId);
  const badges = usr ? getUserBadges(usr, d).filter(badge => badge.earned && badge.selected).map(({ claimProof, claimStatus, ...badge }) => badge) : [];
  return { id: t.id, html: t.html, rating: t.rating, photos: t.photos || [], likes: t.likesCount ?? (t.likes || []).length, dislikes: (t.dislikes || []).length, views: Math.max(0, Math.round(Number(t.views) || 0)), likedBy: t.likes || [], dislikedBy: t.dislikes || [], createdAt: t.createdAt, productId: t.productId,
    author: usr?.username || t.name, avatar: usr?.avatar || '', admin: usr?.role === 'admin', badges, productTitle: p?.title || '', ncom: d.comments.filter(c => c.tid === t.id).length };
}
