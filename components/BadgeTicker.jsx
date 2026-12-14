'use client';
import Link from 'next/link';
import { DragRow } from './HomeBits';
import { BadgeMark } from './BadgeUI';

function BadgeItem({ badge, userId, duplicate = false }) {
  const destination = `/profil/pencapaian#badge-${badge.id}`;
  const href = userId ? destination : `/login?next=${encodeURIComponent(destination)}`;
  const taskBadge = { ...badge, description: badge.taskDescription || badge.description };
  const amount = badge.unit === 'rupiah'
    ? `Rp${badge.progress.toLocaleString('id-ID')} / Rp${badge.threshold.toLocaleString('id-ID')}`
    : `${badge.progress} / ${badge.threshold} ${badge.unit}`;
  return <div className="badge-ticker-item" aria-hidden={duplicate || undefined}>
    <BadgeMark badge={taskBadge} href={href} tabIndex={duplicate ? -1 : undefined} fullTooltip />
    <span className="badge-ticker-copy"><b>{badge.name}</b><small>{amount}</small></span>
  </div>;
}

export default function BadgeTicker({ badges = [], userId }) {
  if (!badges.length) return null;
  return <section className="badge-shelf section" aria-label="Badge Sobat">
    <div className="wrap">
      <div className="badge-shelf-heading"><h2 className="h3">Badge Sobat</h2><Link href={userId ? '/profil/pencapaian' : `/login?next=${encodeURIComponent('/profil/pencapaian')}`} className="link-blue">Lihat progress &gt;</Link></div>
      <DragRow className="badge-ticker">
        <div className="badge-ticker-track">
          {badges.map(badge => <BadgeItem key={badge.id} badge={badge} userId={userId} />)}
          {badges.map(badge => <BadgeItem key={`${badge.id}-repeat`} badge={badge} userId={userId} duplicate />)}
        </div>
      </DragRow>
    </div>
  </section>;
}