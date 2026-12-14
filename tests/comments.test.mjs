import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMENT_COOLDOWN_MS, commentCooldownRemaining } from '../lib/comments.js';

test('comment cooldown applies to the same customer across replies and testimonials', () => {
  const now = 100_000;
  const comments = [
    { userId: 'customer-1', tid: 't1', parentId: '' , at: now - 30_000 },
    { userId: 'customer-2', tid: 't2', parentId: 'c1', at: now - 1_000 }
  ];
  assert.equal(commentCooldownRemaining(comments, 'customer-1', now), 30_000);
  assert.equal(commentCooldownRemaining(comments, 'customer-2', now), COMMENT_COOLDOWN_MS - 1_000);
});

test('comment cooldown expires after one minute and ignores other customers', () => {
  const now = 100_000;
  const comments = [{ userId: 'customer-1', at: now - COMMENT_COOLDOWN_MS }];
  assert.equal(commentCooldownRemaining(comments, 'customer-1', now), 0);
  assert.equal(commentCooldownRemaining(comments, 'customer-2', now), 0);
});