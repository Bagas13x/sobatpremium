// Judul dipecah per kata; animasi dijalankan oleh PageFX saat di-scroll.
import { Fragment } from 'react';
export default function Split({ text, as: Tag = 'h2', className = '', style, children }) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  return (
    <Tag className={'split ' + className} style={style} aria-label={text}>
      {words.map((w, i) => <Fragment key={i}><span className="w" aria-hidden="true"><span className="wi">{w}</span></span>{i < words.length - 1 ? ' ' : ''}</Fragment>)}
      {children}
    </Tag>
  );
}
