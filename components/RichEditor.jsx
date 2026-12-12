'use client';
// Editor teks dengan toolbar (undo, redo, bold, italic, underline, paragraf, heading, kutip, ukuran, bullet).
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { sanitize } from '@/lib/sanitize';
const U = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>;
const R = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h3" /></svg>;
const RichEditor = forwardRef(function RichEditor({ initial = '', placeholder = 'Tulis di sini...', foot, plainOnly = false, onTextChange }, ref) {
  const ed = useRef(null); const [on, setOn] = useState({}); const [text, setText] = useState('');
  const escapeText = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const htmlToText = h => {
    if (typeof document === 'undefined') return '';
    const el = document.createElement('div');
    el.innerHTML = sanitize(h);
    return el.textContent || '';
  };
  useEffect(() => {
    if (plainOnly) setText(htmlToText(initial));
  }, [initial, plainOnly]);
  useEffect(() => {
    if (!plainOnly && ed.current) ed.current.innerHTML = sanitize(initial);
  }, [initial, plainOnly]);
  useImperativeHandle(ref, () => ({
    get: () => plainOnly
      ? text.split(/\n{2,}/).map(p => `<p>${p.split('\n').map(escapeText).join('<br>')}</p>`).join('')
      : sanitize(ed.current.innerHTML),
    set: h => { if (plainOnly) setText(htmlToText(h)); else if (ed.current) ed.current.innerHTML = sanitize(h); },
    setText: value => { if (plainOnly) setText(String(value || '')); },
    clear: () => { if (plainOnly) setText(''); else if (ed.current) ed.current.innerHTML = ''; }
  }));
  const sync = () => { const s = {}; ['bold', 'italic', 'underline', 'insertUnorderedList'].forEach(c => { try { s[c] = document.queryCommandState(c); } catch { } }); setOn(s); };
  const cmd = (c, v = null) => { ed.current.focus(); document.execCommand(c, false, v); sync(); };
  const block = t => { ed.current.focus(); const cur = String(document.queryCommandValue('formatBlock') || '').toLowerCase(); document.execCommand('formatBlock', false, cur === t && t !== 'p' ? '<p>' : `<${t}>`); sync(); };
  const size = s => { ed.current.focus(); document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, s); };
  const B = ({ c, children, cls = '', title }) => <button type="button" className={cls + (on[c] ? ' on' : '')} title={title} onMouseDown={e => e.preventDefault()} onClick={() => cmd(c)}>{children}</button>;
  const K = ({ f, children }) => <button type="button" onMouseDown={e => e.preventDefault()} onClick={f}>{children}</button>;
  if (plainOnly) return (
    <div className="editor">
      <textarea
        ref={ed}
        className="editable textarea-editor"
        placeholder={placeholder}
        value={text}
        onChange={e => { setText(e.target.value); onTextChange?.(e.target.value); }}
        onFocus={() => window.__lenis?.stop()}
        onBlur={() => window.__lenis?.start()}
        aria-label={placeholder}
        maxLength={20000}
      />
      {foot}
    </div>
  );
  return (
    <div className="editor">
      <div className="toolbar">
        <B c="undo" cls="ico" title="Undo"><U /></B><B c="redo" cls="ico" title="Redo"><R /></B><span className="sep" />
        <B c="bold">Bold</B><B c="italic">Italic</B><B c="underline">Underline</B>
        <K f={() => block('p')}>Paragraph</K><K f={() => block('h2')}>Heading</K><K f={() => block('h3')}>Subheading</K><K f={() => block('blockquote')}>Kutip</K>
        <K f={() => size('2')}>Kecil</K><K f={() => size('3')}>Normal</K><K f={() => size('5')}>Besar</K>
        <B c="insertUnorderedList">Bullet List</B>
      </div>
      <div ref={ed} className="editable rich" contentEditable suppressContentEditableWarning data-ph={placeholder} data-lenis-prevent role="textbox" aria-multiline="true" spellCheck
        onInput={sync} onKeyUp={sync} onMouseUp={sync}
        onPaste={e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); }}
        onFocus={() => window.__lenis?.stop()} onBlur={() => window.__lenis?.start()} />
      {foot}
    </div>
  );
});
export default RichEditor;
