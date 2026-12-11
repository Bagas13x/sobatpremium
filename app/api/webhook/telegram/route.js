import { db, update } from '@/lib/db';
import { markPaid, report, logAct } from '@/lib/orders';
import { notify } from '@/lib/notify';
import { telegramApi } from '@/lib/telegram';
import { sid, STATUS } from '@/lib/format';
import { ok, fail, handle, body, str } from '@/lib/api';

export const dynamic = 'force-dynamic';

const findOrder = (d, value) => {
  const key = String(value || '').trim().toLowerCase();
  return d.orders.find(o => o.id.toLowerCase() === key || o.id.slice(0, 8).toLowerCase() === key);
};

const isAdminChat = chatId => String(chatId || '') === String(process.env.TG_CHAT_ID || '');

async function answerCallback(callback, text) {
  await telegramApi('answerCallbackQuery', { callback_query_id: callback.id, text, show_alert: false });
}

export const POST = handle(async req => {
  if (!process.env.TG_BOT_TOKEN || !process.env.TG_CHAT_ID) return fail('Telegram belum dikonfigurasi', 503);
  if (process.env.TG_WEBHOOK_SECRET && req.headers.get('x-telegram-bot-api-secret-token') !== process.env.TG_WEBHOOK_SECRET) return fail('Secret webhook tidak valid', 401);

  const updateData = await body(req);
  const callback = updateData.callback_query;
  if (callback) {
    const chatId = callback.message?.chat?.id;
    if (!isAdminChat(chatId)) return ok({ ignored: true });
    const [action, orderId] = String(callback.data || '').split(':', 2);
    const order = findOrder(await db(), orderId);
    if (!order) return answerCallback(callback, 'Pesanan tidak ditemukan').then(() => ok({ ok: true }));

    if (action === 'paid') {
      if (order.paidAt) return answerCallback(callback, 'Pesanan sudah lunas').then(() => ok({ ok: true }));
      await update(d => markPaid(d, d.orders.find(o => o.id === order.id), {
        trx_id: 'TG-' + sid().toUpperCase(), amount: order.total, unique_code: 0,
        status: 'paid', provider: 'telegram', mode: 'manual'
      }));
      const fresh = (await db()).orders.find(o => o.id === order.id);
      notify(report((await db()), fresh, 'LUNAS VIA TELEGRAM'), 'pembayaran');
      await answerCallback(callback, 'Status diperbarui: Sudah Bayar');
      return ok({ ok: true });
    }

    if (action === 'unpaid') {
      if (order.paidAt) return answerCallback(callback, 'Pesanan lunas tidak bisa dikembalikan').then(() => ok({ ok: true }));
      await update(d => {
        const item = d.orders.find(o => o.id === order.id);
        item.status = 'belum_bayar';
        if (item.payment) item.payment.status = 'pending';
        logAct(d, item.userId, `Status #${item.id.slice(0, 8)} → ${STATUS.belum_bayar} via Telegram`);
      });
      await answerCallback(callback, 'Status diperbarui: Belum Bayar');
      return ok({ ok: true });
    }

    if (action === 'note') {
      await answerCallback(callback, 'Balas pesan order ini dengan catatan');
      return ok({ ok: true });
    }
    return answerCallback(callback, 'Tindakan tidak dikenal').then(() => ok({ ok: true }));
  }

  const message = updateData.message;
  if (!message || !isAdminChat(message.chat?.id)) return ok({ ignored: true });
  const text = str(message.text, 1500);
  if (!text) return ok({ ignored: true });

  const d = await db();
  const repliedId = message.reply_to_message?.message_id;
  const repliedOrderId = repliedId ? d.telegramLinks?.[String(repliedId)] : '';
  const command = text.match(/^\/catatan(?:@\w+)?\s+([\w-]+)\s+(.+)$/is);
  const order = findOrder(d, repliedOrderId || command?.[1]);
  const note = repliedOrderId ? text : command?.[2];
  if (!order || !note) {
    await telegramApi('sendMessage', { chat_id: message.chat.id, text: 'Gunakan /catatan <id-order> <teks> atau reply pesan order dengan catatan.' });
    return ok({ ok: true });
  }

  await update(data => {
    const item = data.orders.find(o => o.id === order.id);
    item.comments.push({ by: 'admin', text: note.slice(0, 500), at: Date.now() });
    logAct(data, item.userId, `Catatan admin #${item.id.slice(0, 8)} dari Telegram`);
  });
  await telegramApi('sendMessage', { chat_id: message.chat.id, text: `Catatan terkirim ke order #${order.id.slice(0, 8)}.` });
  return ok({ ok: true });
});
