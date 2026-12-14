'use client';
import { BadgeMark } from './BadgeUI';

function BadgeItem({ badge, userId, duplicate = false }) {
  const destination = `/profil/pencapaian#badge-${badge.id}`;
  const href = userId ? destination : `/login?next=${encodeURIComponent(destination)}`;
  const taskBadge = { ...badge, description: badge.taskDescription || badge.description };
  return <BadgeMark badge={taskBadge} href={href} tabIndex={duplicate ? -1 : undefined} fullTooltip iconOnly ariaHidden={duplicate} />;
}

export default function BadgeTicker({ badges = [], userId }) {
  if (!badges.length) return null;
  return <div className="mq-row rev mq-badge-row" role="group" aria-label="Badge Sobat">
    {badges.map(badge => <BadgeItem key={badge.id} badge={badge} userId={userId} />)}
    {badges.map(badge => <BadgeItem key={`${badge.id}-repeat`} badge={badge} userId={userId} duplicate />)}
  </div>;
}