import 'server-only';

// Integrasi KiPay QRIS (https://kipay.biz.id/docs). API key HANYA di server.
const BASE = 'https://api.kipay.biz.id/api/pay';
export const kipayMode = () => process.env.KIPAY_API_KEY ? 'live' : 'unconfigured';
/** Link halaman pembayaran KiPay (cadangan bila pembuatan QR lewat API gagal). */
export const payLink = () => process.env.KIPAY_PAY_LINK || '';
const base = () => {
  if (!process.env.KIPAY_API_KEY) throw new Error('KIPAY_API_KEY belum dikonfigurasi');
  return `${BASE}/${encodeURIComponent(process.env.KIPAY_API_KEY)}/transactions`;
};

async function call(path, init = {}) {
  let r;
  try { r = await fetch(base() + path, { ...init, headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(init.headers || {}) }, cache: 'no-store', signal: AbortSignal.timeout(15000) }); }
  catch (e) { throw new Error('Server KiPay tidak bisa dihubungi: ' + (e.name === 'TimeoutError' ? 'waktu habis' : e.message)); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || d.message || `KiPay menolak permintaan (${r.status})`);
  return d;
}
export async function createTx(amount, note) {
  return call('', { method: 'POST', body: JSON.stringify({ amount: Math.round(amount), note: String(note).slice(0, 120) }) });
}
export async function getTx(trx) {
  return call('/' + encodeURIComponent(trx));
}
export async function cancelTx(trx, token) {
  return call('/' + encodeURIComponent(trx) + '/cancel', { method: 'POST', headers: { Authorization: 'Bearer ' + token } });
}
