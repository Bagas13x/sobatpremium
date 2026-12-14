export function withSobat(message, type = '') {
  let text = String(message ?? '').trim().replace(/[.!?\u2026]+$/u, '').trim();
  if (!text) return 'Sip, Sobat.';
  if (type === 'ok' && !/^(sip|yeay|mantap|cakep|makasih)\b/i.test(text)) text = `Sip, ${text}`;
  if (type === 'err' && !/^(waduh|yah|duh)\b/i.test(text)) text = `Waduh, ${text}`;
  return /\bsobat$/i.test(text) ? `${text}.` : `${text}, Sobat.`;
}