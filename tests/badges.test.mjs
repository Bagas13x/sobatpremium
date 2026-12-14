import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_BADGES, getPublicEarnedBadges, getUserBadges } from '../lib/badges.js';

test('badge progress uses paid orders, streaks, comments, and published testimonials', () => {
  const user = { id: 'u1', streak: { best: 7, current: 2 } };
  const data = {
    orders: [
      { userId: 'u1', paidAt: 1, total: 700_000 },
      { userId: 'u1', paidAt: 2, total: 300_000 },
      { userId: 'u1', paidAt: null, total: 900_000 }
    ],
    comments: Array.from({ length: 25 }, (_, i) => ({ id: String(i), userId: 'u1' })),
    testimonials: [
      ...Array.from({ length: 5 }, (_, i) => ({ id: String(i), userId: 'u1', status: 'tampil' })),
      { id: 'hidden', userId: 'u1', status: 'pending' }
    ]
  };
  const badges = getUserBadges(user, data);
  assert.equal(badges.length, 6);
  assert.deepEqual(badges.filter(badge => badge.earned).map(badge => badge.id), ['streak', 'sultan', 'comment-king', 'reviewer']);
  assert.equal(badges.find(badge => badge.id === 'loyal').earned, false);
  assert.equal(badges.find(badge => badge.id === 'sultan').progress, 1_000_000);
  assert.equal(badges.find(badge => badge.id === 'loyal').progress, 2);
});

test('comment badge unlocks on the 25th comment or reply', () => {
  const user = { id: 'u1' };
  const data = { comments: Array.from({ length: 24 }, (_, i) => ({ id: String(i), userId: 'u1', parentId: i % 2 ? 'parent' : '' })) };
  assert.equal(getUserBadges(user, data).find(badge => badge.id === 'comment-king').earned, false);

  data.comments.push({ id: '25', userId: 'u1', parentId: 'parent' });
  const badge = getUserBadges(user, data).find(item => item.id === 'comment-king');
  assert.equal(badge.progress, 25);
  assert.equal(badge.earned, true);
  assert.equal(badge.selected, true);
});

test('admin override unlocks a badge without changing its earned progress', () => {
  const badges = getUserBadges({ id: 'u1', badgeOverrides: ['reviewer'] }, { orders: [], comments: [], testimonials: [] });
  const reviewer = badges.find(badge => badge.id === 'reviewer');
  assert.equal(reviewer.progress, 0);
  assert.equal(reviewer.earned, true);
  assert.equal(reviewer.manuallyAwarded, true);
});

test('published testimonials show manually awarded badges outside the showcase selection', () => {
  const data = {
    badges: DEFAULT_BADGES,
    badgeClaims: [{ id: 'c1', userId: 'u1', badgeId: 'reviewer', proof: 'https://example.test/proof', status: 'approved', createdAt: 1 }]
  };
  const badges = getPublicEarnedBadges({ id: 'u1', badgeOverrides: ['reviewer'], badgeShowcase: [] }, data);
  assert.deepEqual(badges.map(badge => badge.id), ['reviewer']);
  assert.equal(badges[0].selected, true);
  assert.equal('claimProof' in badges[0], false);
  assert.equal('claimStatus' in badges[0], false);
});

test('default showcase selects at most five earned badges and custom manual tasks retain claim state', () => {
  const allEarned = {
    id: 'u1', streak: { best: 7 },
    badgeOverrides: ['share-sobat']
  };
  const activity = {
    badges: DEFAULT_BADGES,
    orders: Array.from({ length: 10 }, (_, i) => ({ userId: 'u1', paidAt: i + 1, total: 100_000 })),
    comments: Array.from({ length: 25 }, (_, i) => ({ id: String(i), userId: 'u1' })),
    testimonials: Array.from({ length: 5 }, (_, i) => ({ id: String(i), userId: 'u1', status: 'tampil' })),
    badgeClaims: [{ id: 'c1', userId: 'u1', badgeId: 'share-sobat', proof: 'https://social.example/post/1', status: 'approved', createdAt: 2 }]
  };
  const badges = getUserBadges(allEarned, activity);
  assert.equal(badges.filter(badge => badge.earned).length, 6);
  assert.equal(badges.filter(badge => badge.selected).length, 5);
  assert.equal(badges.find(badge => badge.id === 'share-sobat').claimStatus, 'approved');

  const pending = getUserBadges({ id: 'u2' }, {
    badges: [{ id: 'social-custom', name: 'Sosial', description: 'Bagikan', taskDescription: 'Tempel bukti', metric: 'manual', threshold: 1, unit: 'tugas', active: true }],
    badgeClaims: [{ id: 'c2', userId: 'u2', badgeId: 'social-custom', proof: 'https://social.example/post/2', status: 'pending', createdAt: 3 }]
  });
  assert.equal(pending[0].earned, false);
  assert.equal(pending[0].claimStatus, 'pending');
});