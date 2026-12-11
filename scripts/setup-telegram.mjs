const baseUrl = String(process.env.APP_URL || '').replace(/\/$/, '');
if (!baseUrl) throw new Error('APP_URL belum diisi, contoh: https://domain-kamu');
if (!process.env.TG_BOT_TOKEN) throw new Error('TG_BOT_TOKEN belum diisi');
if (!process.env.TG_WEBHOOK_SECRET) throw new Error('TG_WEBHOOK_SECRET belum diisi');

const response = await fetch(`https://api.telegram.org/bot${process.env.TG_BOT_TOKEN}/setWebhook`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    url: `${baseUrl}/api/webhook/telegram`,
    secret_token: process.env.TG_WEBHOOK_SECRET,
    allowed_updates: ['message', 'callback_query']
  })
});
const data = await response.json();
if (!response.ok || !data.ok) throw new Error(data.description || 'Gagal memasang webhook Telegram');
console.log(`Webhook Telegram aktif: ${baseUrl}/api/webhook/telegram`);
