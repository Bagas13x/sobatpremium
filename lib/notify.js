import 'server-only';
import { update } from './db';
import { sid } from './format';
import { telegramApi, telegramConfigured, orderKeyboard } from './telegram';
import { supabaseConfigured, supabaseSelected } from './store/supabase';

/** Kirim laporan ke Telegram & WhatsApp (Fonnte). Token hanya dibaca dari environment server. */
export async function notify(text, kind = 'laporan') {
  const result = {};
  const jobs = [];
  const invoice = text.match(/Invoice: #([^\n]+)/)?.[1]?.trim();
  if (telegramConfigured()) jobs.push((async () => {
    try {
      const message = await telegramApi('sendMessage', {
        chat_id: process.env.TG_CHAT_ID,
        text,
        reply_markup: invoice ? orderKeyboard(invoice) : undefined
      });
      result.telegram = true;
      if (invoice && message?.message_id) await update(d => {
        d.telegramLinks ||= {};
        d.telegramLinks[String(message.message_id)] = invoice;
        d.telegramLinks = Object.fromEntries(Object.entries(d.telegramLinks).slice(-200));
      });
    } catch (e) { result.telegram = String(e.message); }
  })());
  if (process.env.FONNTE_TOKEN && process.env.WA_TARGET) { const fd = new FormData(); fd.append('target', process.env.WA_TARGET); fd.append('message', text); jobs.push(fetch('https://api.fonnte.com/send', { method: 'POST', headers: { Authorization: process.env.FONNTE_TOKEN }, body: fd }).then(r => result.whatsapp = r.ok).catch(e => result.whatsapp = String(e.message))); }
  await Promise.all(jobs);
  if (!jobs.length) result.lokal = 'Token Telegram/WhatsApp belum diisi di .env';
  await update(d => { d.notifLog.unshift({ id: sid(), kind, text, at: Date.now(), result }); d.notifLog = d.notifLog.slice(0, 150); });
  return result;
}
export const notifyStatus = () => ({ telegram: telegramConfigured(), whatsapp: !!(process.env.FONNTE_TOKEN && process.env.WA_TARGET), kipay: !!process.env.KIPAY_API_KEY, database: supabaseSelected() ? supabaseConfigured() : !!(process.env.FIREBASE_SERVICE_ACCOUNT || process.env.FIREBASE_SERVICE_ACCOUNT_FILE || process.env.FIREBASE_SERVICE_ACCOUNT_FALLBACK || process.env.FIREBASE_SERVICE_ACCOUNT_FALLBACK_FILE || process.env.FIREBASE_SERVICE_ACCOUNT_THIRD || process.env.FIREBASE_SERVICE_ACCOUNT_THIRD_FILE || process.env.GOOGLE_APPLICATION_CREDENTIALS), webhook: !!process.env.KIPAY_WEBHOOK_SECRET, session: !!process.env.SESSION_SECRET });
