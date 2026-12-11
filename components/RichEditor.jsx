'use client';
// Editor teks dengan toolbar (undo, redo, bold, italic, underline, paragraf, heading, kutip, ukuran, bullet).
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { sanitize } from '@/lib/sanitize';
const U = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>;
const R = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h3" /></svg>;
const RichEditor = forwardRef(function RichEditor({ initial = '', placeholder = 'Tulis di sini...', foot }, ref) {
  const ed = useRef(null); const [on, setOn] = useState({});
  useImperativeHandle(ref, () => ({ get: () => sanitize(ed.current.innerHTML), set: h => { ed.current.innerHTML = sanitize(h); }, clear: () => { ed.current.innerHTML = ''; } }));
  const sync = () => { const s = {}; ['bold', 'italic', 'underline', 'insertUnorderedList'].forEach(c => { try { s[c] = document.queryCommandState(c); } catch { } }); setOn(s); };
  const cmd = (c, v = null) => { ed.current.focus(); document.execCommand(c, false, v); sync(); };
  const block = t => { ed.current.focus(); const cur = String(document.queryCommandValue('formatBlock') || '').toLowerCase(); document.execCommand('formatBlock', false, cur === t && t !== 'p' ? '<p>' : `<${t}>`); sync(); };
  const size = s => { ed.current.focus(); document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, s); };
  const B = ({ c, children, cls = '', title }) => <button type="button" className={cls + (on[c] ? ' on' : '')} title={title} onMouseDown={e => e.preventDefault()} onClick={() => cmd(c)}>{children}</button>;
  const K = ({ f, children }) => <button type="button" onMouseDown={e => e.preventDefault()} onClick={f}>{children}</button>;
  return (
    <div className="editor">
      <div className="toolbar">
        <B c="undo" cls="ico" title="Undo"><U /></B><B c="redo" cls="ico" title="Redo"><R /></B><span className="sep" />
        <B c="bold">Bold</B><B c="italic">Italic</B><B c="underline">Underline</B>
        <K f={() => block('p')}>Paragraph</K><K f={() => block('h2')}>Heading</K><K f={() => block('h3')}>Subheading</K><K f={() => block('blockquote')}>Kutip</K>
        <K f={() => size('2')}>Kecil</K><K f={() => size('3')}>Normal</K><K f={() => size('5')}>Besar</K>
        <B c="insertUnorderedList">Bullet List</B>
      </div>
      <div ref={ed} className="editable rich" contentEditable suppressContentEditableWarning data-ph={placeholder} data-lenis-prevent onKeyUp={sync} onMouseUp={sync}
        onPaste={e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }}
        dangerouslySetInnerHTML={{ __html: sanitize(initial) }} />
      {foot}
    </div>
  );
});
export default RichEditor;
