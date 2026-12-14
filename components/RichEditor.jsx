'use client';
// Editor teks dengan toolbar (undo, redo, bold, italic, underline, paragraf, heading, kutip, ukuran, bullet).
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { sanitize } from '@/lib/sanitize';
import { uploadFile, toast } from '@/lib/client';
const U = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>;
const R = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h3" /></svg>;
const RichEditor = forwardRef(function RichEditor({ initial = '', placeholder = 'Tulis di sini...', foot, plainOnly = false, onTextChange, allowImages = false }, ref) {
  const ed = useRef(null), imageInput = useRef(null), imageRange = useRef(null), textRange = useRef(null);
  const [on, setOn] = useState({}), [text, setText] = useState(''), [imageBusy, setImageBusy] = useState(false), [imageRadius, setImageRadius] = useState('r16');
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
  const size = s => {
    ed.current.focus();
    const selection = window.getSelection();
    if (textRange.current && ed.current.contains(textRange.current.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(textRange.current);
    }
    document.execCommand('styleWithCSS', false, false);
    document.execCommand('fontSize', false, s);
    textRange.current = null;
  };
  const chooseImages = () => {
    const selection = window.getSelection();
    imageRange.current = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    imageInput.current?.click();
  };
  const insertImages = async e => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    const existing = ed.current?.querySelectorAll('img.policy-photo').length || 0, remaining = Math.max(0, 12 - existing);
    if (!remaining) return toast('Maksimal 12 foto di kebijakan privasi.', 'err');
    if (files.length > remaining) toast('Maksimal 12 foto di kebijakan privasi.', 'err');
    setImageBusy(true);
    try {
      const uploaded = [];
      for (const file of files.slice(0, remaining)) {
        if (!file.type.startsWith('image/')) throw new Error('Pilih file foto.');
        const media = await uploadFile(file);
        if (media?.type !== 'image') throw new Error('Pilih file foto.');
        uploaded.push(media.src);
      }
      ed.current.focus();
      const selection = window.getSelection();
      selection.removeAllRanges();
      if (imageRange.current && ed.current.contains(imageRange.current.commonAncestorContainer)) selection.addRange(imageRange.current);
      const photos = uploaded.map(src => `<img class="policy-photo ${imageRadius}" src="${src}" alt="">`).join('');
      document.execCommand('insertHTML', false, uploaded.length > 1 ? `<div class="policy-gallery">${photos}</div>` : photos);
      imageRange.current = null;
      sync();
    } catch (error) { toast(error.message, 'err'); }
    finally { setImageBusy(false); }
  };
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
        <label className="editor-size">Ukuran<select aria-label="Ukuran teks" defaultValue="4" onMouseDown={() => {
          const selection = window.getSelection();
          textRange.current = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
        }} onChange={e => size(e.target.value)}>{[['1', 'Paling kecil'], ['2', 'Kecil'], ['3', 'Agak kecil'], ['4', 'Normal'], ['5', 'Agak besar'], ['6', 'Besar'], ['7', 'Paling besar']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <B c="insertUnorderedList">Bullet List</B>
        {allowImages && <><span className="sep" /><K f={() => !imageBusy && chooseImages()}>{imageBusy ? 'Mengunggah...' : 'Foto'}</K><label className="editor-radius">Radius<select value={imageRadius} onChange={e => setImageRadius(e.target.value)} aria-label="Radius foto"><option value="r0">0 px</option><option value="r8">8 px</option><option value="r16">16 px</option><option value="r24">24 px</option><option value="r50">50%</option></select></label><input ref={imageInput} type="file" accept="image/*" multiple className="sr" onChange={insertImages} /></>}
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
