import Link from 'next/link';
import Media from './Media';
import { IChev } from './Icons';
import { rp, fmtD } from '@/lib/format';

export function ProductCard({ p, rank, voucher }) {
  return (
    <Link href={`/produk/${p.id}`} className="pcard3 reveal" aria-label={`${p.title}, ${rp(p.price)}`}>
      <div className="ph"><Media m={p.media} title={p.title} /></div>
      <div className="tags">{voucher && <span className="chip pink">Kode {voucher.code}</span>}</div>
      {rank ? <span className="rank">{rank}</span> : null}
      <div className="glass">
        <div className="tx">
          <b className="t">{p.title}</b>
          <span className="pr">{rp(p.price)}</span>
          <span className={'stok' + (p.stock < 10 ? ' low' : '')}>{p.stock > 0 ? <><b>Stok:</b> <b>{p.stock}</b></> : <b>Stok habis</b>}</span>
        </div>
        <span className="go" aria-hidden><IChev size={20} /></span>
      </div>
    </Link>
  );
}
export function NewsCard({ n }) {
  return (
    <Link href={`/news/${n.id}`} className="card ncard reveal">
      <div className="media"><Media m={n.media} title={n.title} /></div>
      <div className="body"><div className="meta"><span className="chip pink">{n.tag}</span><span>{fmtD(n.createdAt)}</span></div>
        <h3 className="title">{n.title}</h3><p className="ex">{n.excerpt}</p></div>
    </Link>
  );
}
export function InfoCard({ x, i, style }) {
  const has = !!x.media?.src;
  return (
    <Link href={`/informasi/${x.id}`} style={style} className={`icard ${x.size || 'normal'} ${has ? 'has-media' : (x.color || 'c-blue')} reveal`}>
      {has && <><div className="bg"><Media m={x.media} title={x.title} /></div><div className="shade" /></>}
      <span className="big-n">{String(i + 1).padStart(2, '0')}</span>
      <div className="txt"><span className={'chip' + (has ? '' : ' gray')} style={has ? { background: 'rgba(255,255,255,.2)', color: '#fff' } : undefined}>{x.tag || 'Info'}</span><h3>{x.title}</h3><p>{x.desc}</p></div>
    </Link>
  );
}
