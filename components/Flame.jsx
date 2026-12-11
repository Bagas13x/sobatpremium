// Api streak (SVG + animasi CSS). level menentukan warna; off = abu-abu.
export function Flame({ level = 1, off = false, mini = false }) {
  const hot = level >= 5, mid = level >= 3;
  const outer = off ? '#C9C6BD' : hot ? '#E8452C' : mid ? '#F26A2E' : '#F7913A';
  const inner = off ? '#E4E1D8' : hot ? '#FFB23F' : '#FFC94A';
  return (
    <svg className={'flame' + (off ? ' off' : '') + (mini ? ' mini' : '')} viewBox="0 0 120 140" aria-hidden>
      <path d="M60 4C66 30 98 44 98 88a38 38 0 0 1-76 0c0-20 10-30 18-40 2 12 8 18 14 20C52 48 50 26 60 4z" fill={outer} />
      <g className="f2"><path d="M60 54c4 16 22 22 22 44a22 22 0 0 1-44 0c0-10 5-16 10-22 2 7 5 10 9 11-2-12-1-22 3-33z" fill={inner} /></g>
      {!off && <ellipse cx="60" cy="118" rx="12" ry="7" fill="#FFF3C4" opacity=".85" />}
    </svg>
  );
}
export function FlameBox({ num, level, off }) {
  return (
    <div className="flame-wrap">
      <Flame level={level} off={off} />
      {!off && [0, 1, 2, 3, 4].map(i => <span key={i} className="ember" style={{ left: `${30 + i * 12}%`, '--dx': `${(i - 2) * 14}px`, animationDelay: `${i * .45}s` }} />)}
      <span className="num" data-num>{num}</span>
    </div>
  );
}
