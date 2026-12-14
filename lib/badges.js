export const DEFAULT_BADGES = [
  { id: 'streak', name: 'Api Konsisten', label: 'STREAK', description: 'Capai streak pesanan lunas 7 hari berturut-turut.', taskDescription: 'Selesaikan pesanan lunas dan jaga streak selama 7 hari berturut-turut.', metric: 'streak', threshold: 7, unit: 'hari', icon: 'flame', color: '#D9452B', active: true },
  { id: 'sultan', name: 'Sultan Sobat', label: 'SULTAN', description: 'Belanja total Rp1.000.000 dari pesanan lunas.', taskDescription: 'Kumpulkan total belanja Rp1.000.000 dari pesanan yang sudah lunas.', metric: 'spend', threshold: 1_000_000, unit: 'rupiah', icon: 'crown', color: '#C58A13', active: true },
  { id: 'comment-king', name: 'Raja Komentar', label: 'KOMENTAR', description: 'Tulis 25 komentar atau balasan di testimoni.', taskDescription: 'Tulis 25 komentar atau balasan yang sopan di halaman testimoni.', metric: 'comments', threshold: 25, unit: 'komentar', icon: 'chat', color: '#3A55C4', active: true },
  { id: 'loyal', name: 'Pelanggan Setia', label: 'SETIA', description: 'Selesaikan 10 pesanan sampai lunas.', taskDescription: 'Selesaikan 10 pesanan hingga lunas.', metric: 'orders', threshold: 10, unit: 'order', icon: 'medal', color: '#16856B', active: true },
  { id: 'reviewer', name: 'Suara Sobat', label: 'REVIEWER', description: 'Bagikan 5 testimoni yang ditampilkan.', taskDescription: 'Kirim 5 testimoni yang lolos moderasi dan tampil di website.', metric: 'testimonials', threshold: 5, unit: 'testimoni', icon: 'star', color: '#B4488A', active: true },
  { id: 'share-sobat', name: 'Sahabat Sobat', label: 'SHARE', description: 'Bagikan website Sobat Premium ke media sosial.', taskDescription: 'Bagikan tautan website ke akun media sosialmu, lalu tempel tautan posting publik sebagai bukti. Admin akan memeriksa pengajuan.', metric: 'manual', threshold: 1, unit: 'tugas', icon: 'star', color: '#147D92', active: true }
];
export const BADGES = DEFAULT_BADGES;

export function getUserBadges(user, data) {
  const paidOrders = (data.orders || []).filter(order => order.userId === user.id && order.paidAt);
  const values = {
    streak: Math.max(Number(user.streak?.best) || 0, Number(user.streak?.current) || 0),
    spend: paidOrders.reduce((sum, order) => sum + (Number(order.total) || 0), 0),
    comments: (data.comments || []).filter(comment => comment.userId === user.id).length,
    orders: paidOrders.length,
    testimonials: (data.testimonials || []).filter(testimonial => testimonial.userId === user.id && testimonial.status === 'tampil').length
  };
  const definitions = (Array.isArray(data.badges) ? data.badges : DEFAULT_BADGES).filter(badge => badge.active !== false);
  const manual = new Set(Array.isArray(user.badgeOverrides) ? user.badgeOverrides : []);
  const claims = (data.badgeClaims || []).filter(claim => claim.userId === user.id);
  const metricUnits = { streak: 'hari', spend: 'rupiah', comments: 'komentar', orders: 'order', testimonials: 'testimoni', manual: 'tugas' };
  const defaultSelection = definitions.filter(badge => {
    const metric = badge.metric || badge.id, threshold = Math.max(1, Number(badge.threshold) || 1);
    return manual.has(badge.id) || (metric !== 'manual' && (values[metric] || 0) >= threshold);
  }).slice(0, 5).map(badge => badge.id);
  const selectedIds = new Set((Array.isArray(user.badgeShowcase) ? user.badgeShowcase : defaultSelection).slice(0, 5));
  return definitions.map(badge => {
    const metric = badge.metric || badge.id;
    const threshold = Math.max(1, Number(badge.threshold) || 1);
    const progress = values[metric] || 0;
    const manuallyAwarded = manual.has(badge.id);
    const earned = manuallyAwarded || (metric !== 'manual' && progress >= threshold);
    const latestClaim = claims.filter(claim => claim.badgeId === badge.id).sort((a, b) => b.createdAt - a.createdAt)[0];
    return {
      ...badge, label: badge.label || String(badge.name || 'BADGE').slice(0, 14).toUpperCase(), metric, threshold, unit: !badge.unit || (badge.unit === 'tugas' && metric !== 'manual') ? metricUnits[metric] || 'kali' : badge.unit,
      taskDescription: badge.taskDescription || badge.description, progress, earned, manuallyAwarded,
      claimStatus: latestClaim?.status || '', claimProof: latestClaim?.proof || '',
      selected: selectedIds.has(badge.id) && earned
    };
  });
}

export function getPublicEarnedBadges(user, data) {
  return getUserBadges(user, data).filter(badge => badge.earned).map(({ claimProof, claimStatus, ...badge }) => ({ ...badge, selected: true }));
}