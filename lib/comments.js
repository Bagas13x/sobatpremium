export const COMMENT_COOLDOWN_MS = 60_000;

export function commentCooldownRemaining(comments, userId, now = Date.now()) {
  const lastCommentAt = (comments || []).reduce((latest, comment) => (
    comment.userId === userId ? Math.max(latest, Number(comment.at) || 0) : latest
  ), 0);
  return Math.max(0, lastCommentAt + COMMENT_COOLDOWN_MS - now);
}