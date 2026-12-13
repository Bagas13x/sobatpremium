const S = p => ({ width: p.size || 20, height: p.size || 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: p.w || 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true });
export const ICart = p => <svg {...S(p)}><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /><path d="M2.5 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21.5 8H6.3" /></svg>;
export const IArrow = p => <svg {...S(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const IChev = p => <svg {...S(p)}><path d="m9 5 7 7-7 7" /></svg>;
export const IX = p => <svg {...S(p)}><path d="M6 6l12 12M18 6 6 18" /></svg>;
export const IPlus = p => <svg {...S(p)}><path d="M12 5v14M5 12h14" /></svg>;
export const IEdit = p => <svg {...S({ size: 15, ...p })}><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>;
export const IBell = p => <svg {...S({ size: 24, ...p })}><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0" /></svg>;
export const IGlobe = p => <svg {...S({ w: 1.8, ...p })}><circle cx="12" cy="12" r="9.5" /><path d="M2.5 12h19M12 2.5c3 3.2 3 15.8 0 19M12 2.5c-3 3.2-3 15.8 0 19" /></svg>;
export const IMapPin = p => <svg {...S({ size: 18, ...p })}><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
export const ILeft = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M15 5 7 12l8 7z" /></svg>;
export const IRight = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="m9 5 8 7-8 7z" /></svg>;
export const ICard = () => <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M4 5h16a2 2 0 0 1 2 2v2H2V7a2 2 0 0 1 2-2zm-2 7h20v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zm3 3v1.5h5V15z" /></svg>;
export const IQR = p => <svg {...S(p)}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14v2M17 20h4M20 18v2" /></svg>;
export const IReceipt = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M5 2h14v20l-2.3-1.5L14.3 22 12 20.5 9.7 22l-2.4-1.5L5 22zm3 5v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z" /></svg>;
export const ITrash = () => <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z" /></svg>;
export const IStar = () => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" /></svg>;
export const ICheck = p => <svg {...S({ w: 3, ...p })}><path d="m5 12 5 5 9-10" /></svg>;
export const IUp = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M7 10v11H3V10zM7 10l4-8c1.7 0 3 1.3 3 3v4h5.5a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18 21H7" /></svg>;
export const IDown = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M7 14V3H3v11zM7 14l4 8c1.7 0 3-1.3 3-3v-4h5.5a2 2 0 0 0 2-2.3l-1.4-8A2 2 0 0 0 18 3H7" /></svg>;
export const IBubble = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>;
export const IEye = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" /><circle cx="12" cy="12" r="2.5" /></svg>;
export const Starburst = () => <svg viewBox="0 0 100 100" aria-hidden><g className="rot"><path fill="currentColor" d="M50 2 56 34 82 12 66 42 98 44 67 56 88 84 58 68 50 98 42 68 12 84 33 56 2 44 34 42 18 12 44 34z" /></g></svg>;
export const STARBURST_HTML = '<svg viewBox="0 0 100 100"><g class="rot"><path fill="currentColor" d="M50 2 56 34 82 12 66 42 98 44 67 56 88 84 58 68 50 98 42 68 12 84 33 56 2 44 34 42 18 12 44 34z"/></g></svg>';
export const CAT_ICONS = {
  'App Premium': <svg viewBox="0 0 56 56"><rect x="8" y="8" width="40" height="40" rx="12" fill="#3A55C4" /><path d="m23 19 14 9-14 9z" fill="#fff" /><circle cx="45" cy="11" r="6" fill="#F2A7CF" /></svg>,
  Streaming: <svg viewBox="0 0 56 56"><rect x="7" y="12" width="42" height="30" rx="8" fill="#D9452B" /><path d="m24 20 12 7-12 7z" fill="#fff" /><rect x="18" y="45" width="20" height="4" rx="2" fill="#141824" /><circle cx="46" cy="14" r="6" fill="#F8D34A" /></svg>,
  Kerja: <svg viewBox="0 0 56 56"><rect x="8" y="18" width="40" height="28" rx="7" fill="#27406B" /><rect x="20" y="10" width="16" height="10" rx="4" fill="none" stroke="#27406B" strokeWidth="4" /><rect x="8" y="27" width="40" height="5" fill="#F2A7CF" /><circle cx="28" cy="30" r="4" fill="#F8D34A" /></svg>,
  Belajar: <svg viewBox="0 0 56 56"><path d="M6 20 28 9l22 11-22 11z" fill="#3A55C4" /><path d="M15 25v11c0 4 6 8 13 8s13-4 13-8V25l-13 6z" fill="#F2A7CF" /><path d="M48 21v13" stroke="#141824" strokeWidth="3" strokeLinecap="round" /><circle cx="48" cy="36" r="3" fill="#F8D34A" /></svg>,
  Musik: <svg viewBox="0 0 56 56"><circle cx="28" cy="30" r="20" fill="#3A55C4" /><path d="M14 30a14 14 0 0 1 28 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" /><rect x="11" y="29" width="8" height="13" rx="3" fill="#F8D34A" /><rect x="37" y="29" width="8" height="13" rx="3" fill="#F8D34A" /></svg>
};
