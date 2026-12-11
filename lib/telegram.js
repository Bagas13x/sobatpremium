import 'server-only';

export const telegramConfigured = () => !!(process.env.TG_BOT_TOKEN && process.env.TG_CHAT_ID);

export async function telegramApi(method, payload) {
  if (!telegramConfigured()) throw new Error('Telegram belum dikonfigurasi');
  const response = await fetch(`https://api.telegram.org/bot${process.env.TG_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) throw new Error(data.description || `Telegram menolak permintaan (${response.status})`);
  return data.result;
}

export function orderKeyboard(orderId) {
  return {
    inline_keyboard: [[
      { text: 'Sudah Bayar', callback_data: `paid:${orderId}` },
      { text: 'Belum Bayar', callback_data: `unpaid:${orderId}` }
    ], [{ text: 'Tambah Catatan', callback_data: `note:${orderId}` }]]
  };
}
