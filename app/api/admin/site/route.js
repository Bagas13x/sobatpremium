import { db, firestoreStatus, update } from '@/lib/db';
import { requireAdmin, publicUser } from '@/lib/auth';
import { sanitize } from '@/lib/sanitize';
import { notifyStatus } from '@/lib/notify';
import { kipayMode, payLink } from '@/lib/kipay';
import { storeKind } from '@/lib/db';
import { logAct, streakOf } from '@/lib/orders';
import { ok, handle, body, str, num } from '@/lib/api';
import { isSafeLink } from '@/lib/format';
import { cleanMedia } from '@/lib/collections';
export const dynamic = 'force-dynamic';
export const GET = handle(async () => {
  await requireAdmin(); const d = structuredClone(await db());
  delete d.demoTx; delete d.secret; delete d.flags; const { secret, ...settings } = d.settings;
  d.users = d.users.map(u => { const x = publicUser(u); x.streak = streakOf(structuredClone(u)); return x; });
  d.orders.forEach(o => { if (o.payment) delete o.payment.cancel_token; delete o.autoDelivery; });
  return ok({ ...d, settings, env: notifyStatus(), kipayMode: kipayMode(), payLink: payLink(), store: storeKind(), firestoreProjects: await firestoreStatus() });
});
const media = cleanMedia;
const link = (l, d = '/') => isSafeLink(l) ? l : d;
const optionalLink = value => { const url = str(value, 300); return url ? link(url, '') : ''; };
export const PUT = handle(async req => {
  const a = await requireAdmin(); const b = await body(req);
  await update(d => {
    if (b.privacy !== undefined) d.privacy = sanitize(b.privacy);
    if (b.home) {
      const h = b.home, c = h.coin || {}, p = h.popup || {};
      Object.assign(d.home, { headline: str(h.headline, 40) || 'Sobat Premium', red: str(h.red, 40), tagline: str(h.tagline, 300) });
      d.home.coin = { front: media(c.front) || d.home.coin.front, back: media(c.back) || d.home.coin.back, interval: num(c.interval, 3, 60) || 10, label: str(c.label, 40), link: link(c.link, '/produk') };
      const marks = Array.isArray(h.paymentMarks) ? h.paymentMarks.slice(0, 8) : d.home.paymentMarks || [];
      d.home.paymentMarks = marks.map((mark, index) => ({ id: str(mark.id, 80) || `payment-${index + 1}`, name: str(mark.name, 40), width: num(mark.width ?? 132, 48, 220), media: media(mark.media) }));
      while (d.home.paymentMarks.length < 3) d.home.paymentMarks.push({ id: `payment-${d.home.paymentMarks.length + 1}`, name: '', media: null });
      d.home.popup = { active: !!p.active, title: str(p.title, 80), text: str(p.text, 400), button: str(p.button, 40), link: link(p.link, '/produk'), media: media(p.media) };
    }
    if (b.settings) {
      const s = b.settings;
      Object.assign(d.settings, {
        storeName: str(s.storeName, 60) || 'Sobat Premium', tax: num(s.tax, 0, 1e6), waAdmin: String(s.waAdmin || '').replace(/\D/g, '').slice(0, 16), founder: str(s.founder, 60), founderName: str(s.founderName, 60), expireMin: num(s.expireMin, 1, 120), menuLabel: str(s.menuLabel, 60), rewardValue: num(s.rewardValue, 1000, 1e7), rewardTarget: num(s.rewardTarget, 2, 30),
        footerDescription: str(s.footerDescription ?? d.settings.footerDescription, 300), footerDescriptionUrl: s.footerDescriptionUrl === undefined ? d.settings.footerDescriptionUrl || '' : optionalLink(s.footerDescriptionUrl),
        footerPrivacyLabel: str(s.footerPrivacyLabel ?? d.settings.footerPrivacyLabel, 120), footerPrivacyUrl: s.footerPrivacyUrl === undefined ? d.settings.footerPrivacyUrl || '/privasi' : optionalLink(s.footerPrivacyUrl),
        footerBigText: str(s.footerBigText ?? d.settings.footerBigText, 80), footerBigUrl: s.footerBigUrl === undefined ? d.settings.footerBigUrl || '' : optionalLink(s.footerBigUrl),
        footerCopyrightText: str(s.footerCopyrightText ?? d.settings.footerCopyrightText, 80), footerCopyrightUrl: s.footerCopyrightUrl === undefined ? d.settings.footerCopyrightUrl || '' : optionalLink(s.footerCopyrightUrl),
        footerLocationText: str(s.footerLocationText ?? d.settings.footerLocationText, 120), footerLocationUrl: s.footerLocationUrl === undefined ? d.settings.footerLocationUrl || '' : optionalLink(s.footerLocationUrl)
      });
    }
    logAct(d, a.id, 'Admin memperbarui pengaturan situs');
  });
  return ok({});
});
