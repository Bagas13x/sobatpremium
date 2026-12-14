'use client';
import { DragRow } from './HomeBits';
import { BadgeMark } from './BadgeUI';
import Split from './Split';

function BadgeItem({ badge, userId, duplicate = false }) {
  const destination = `/profil/pencapaian#badge-${badge.id}`;
  const href = userId ? destination : `/login?next=${encodeURIComponent(destination)}`;
  const taskBadge = { ...badge, description: badge.taskDescription || badge.description };
  return <BadgeMark badge={taskBadge} href={href} tabIndex={duplicate ? -1 : undefined} fullTooltip iconOnly ariaHidden={duplicate} />;
}

export default function BadgeTicker({ badges = [], userId }) {
  if (!badges.length) return null;
  return <section className="badge-shelf section" aria-label="Badge Sobat">
    <div className="wrap">
      <div className="sec-head badge-shelf-heading"><div className="left"><Split className="h2" text="Badge Sobat" /></div></div>
      <DragRow className="badge-ticker">
        <div className="badge-ticker-track">
          {badges.map(badge => <BadgeItem key={badge.id} badge={badge} userId={userId} />)}
          {badges.map(badge => <BadgeItem key={`${badge.id}-repeat`} badge={badge} userId={userId} duplicate />)}
        </div>
      </DragRow>
    </div>
  </section>;
}