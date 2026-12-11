import Link from 'next/link';
import { Flame, FlameBox } from './Flame';
import { rp, dayKey } from '@/lib/format';
export default function StreakCard({ streak, target = 7, reward = 20000, vouchers = [], loggedIn }) {
  const st = streak || { progress: 0, current: 0, best: 0, total: 0, days: [], rewards: [] };
  const last7 = Array.from({ length: 7 }, (_, i) => dayKey(Date.now() - (6 - i) * 864e5));
  const wd = d => new Date(d + 'T12:00:00+07:00').toLocaleDateString('id-ID', { weekday: 'short', timeZone: 'Asia/Jakarta' }).slice(0, 3);
  const off = !loggedIn || (!st.progress && !st.current);
  return (
    <div className={'streak reveal' + (off ? ' is-off' : '')} id="streak-card">
      <span className="streak-spark spark-a" aria-hidden="true" />
      <span className="streak-spark spark-b" aria-hidden="true" />
      <span className="streak-spark spark-c" aria-hidden="true" />
      <FlameBox num={st.progress} level={Math.max(1, st.progress)} off={off} />
      <div>
        <span className="eyebrow">Streak belanja · {target} lunas = gratis 1 bulan</span>
        <h3 style={{ marginTop: 8 }}>{loggedIn ? (st.current ? `${st.current} hari beruntun` : 'Nyalakan apimu hari ini') : 'Masuk untuk menyalakan streak'}</h3>
        <p className="muted" style={{ fontSize: 14, marginTop: 6 }}>{loggedIn ? `${st.progress} dari ${target} pesanan lunas menuju voucher ${rp(reward)}. Streak tersimpan di akunmu.` : 'Setiap pesanan lunas menambah api. Data streak tersimpan di masing-masing akun.'}</p>
        <div className="streak-days">{Array.from({ length: target }, (_, i) => <span key={i} className={'sday' + (loggedIn && i < st.progress ? ' on' : '')} title={`Pesanan ke-${i + 1}`}><Flame level={i + 1} off={!(loggedIn && i < st.progress)} mini /></span>)}</div>
        <div className="streak-meta"><span>Rekor <b>{loggedIn ? st.best : 0}</b> hari</span><span>Total lunas <b>{loggedIn ? st.total : 0}</b></span><span>7 hari: {last7.map(d => <b key={d} title={d} style={{ color: loggedIn && st.days?.includes(d) ? '#E8452C' : '#C9C6BD', marginRight: 4 }}>{wd(d)}</b>)}</span></div>
        {loggedIn && st.rewards?.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>{st.rewards.map(r => { const v = vouchers.find(x => x.code === r.code); const ready = v && v.used < v.quota; return <span key={r.code} className={'chip ' + (ready ? 'green' : 'gray')}>{r.code} · {ready ? 'siap dipakai' : 'terpakai'}</span>; })}</div>}
        {!loggedIn && <Link href="/login" className="btn btn-blue btn-sm" style={{ marginTop: 14 }}>Masuk sekarang</Link>}
      </div>
    </div>
  );
}
