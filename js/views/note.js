// A single note. Typed notes and captures open here with the rich editor;
// handwritten notes hand over to the handwriting screen. A typed note can show
// as one endless page or as A4 pages (editor/pages.js), chosen per note.

import { html, raw, $, fmtDate, fmtTime, toast, debounce, isWide, downloadText, keepRecent, plainError } from '../util.js';
import * as V from '../vault.js';
import { state } from '../vault.js';
import { isDarkUI, applyTextDefaults } from '../theme.js';
import { newNote, displayTitle, kindName, PAPER_COLORS, textFor, regionColors, typeName, NOTE_TYPES, TEMPLATES, guessRegions, SOURCE_LABEL, labelMap } from '../model.js';
import { docOutline, docLabels, docPlainText } from '../doc.js';
import { compressImage } from '../images.js';
import { rerunOcr } from '../ocr.js';
import { tooltips, openSheet, popover, confirmSheet, menuSheet, notePicker, regionPicker, passphraseSheet, datePicker, labelPicker, labelChipHtml, openLinkedTitle } from '../ui.js';
import { icons } from '../icons.js';
import { focusButtonHtml, toggleFocus, enterNote, leaveNote } from '../focus.js';
import { imagesIn, isTypingTarget } from '../clipimages.js';
import { editGuard, showDoc } from '../editguard.js';
import { linkedWith, mentions, related, subNotes } from '../connections.js';
import { miniMapHtml } from '../minimap.js';
import { notebookPicker } from './notebooks.js';
import { mountPlayer } from './recordings.js';
import { makeEditors, valHtml, fmtVal } from './tableview.js';

let InkView = null;
let BoardView = null;

// Typed and handwritten notes share the route; pick the right screen.
export function mount(el, params, ctx) {
  let inst = null;
  let kind = null;
  const pick = (p) => {
    const n = state.notes.get(p.id);
    const want = n?.kind || (p.id === 'new' ? p.kind : null);
    const k = want === 'ink' || want === 'board' ? want : 'typed';
    if (k === kind && inst) { inst.update?.(p); return; }
    inst?.destroy?.();
    el.innerHTML = '';
    kind = k;
    if (k === 'ink') {
      inst = { destroy() {} };
      const go = (mod) => { if (kind === 'ink') inst = mod.mount(el, p, ctx); };
      if (InkView) go(InkView);
      else import('./inknote.js').then((m) => { InkView = m; go(m); });
    } else if (k === 'board') {
      inst = { destroy() {} };
      const go = (mod) => { if (kind === 'board') inst = mod.mount(el, p, ctx); };
      if (BoardView) go(BoardView);
      else import('./board.js').then((m) => { BoardView = m; go(m); });
    } else inst = mountTyped(el, p, ctx);
  };
  pick(params);
  return {
    update: (p) => pick(p),
    onEvent: (evt) => inst?.onEvent?.(evt),
    destroy: () => inst?.destroy?.(),
  };
}

function mountTyped(el, params, ctx) {
  const compact = !!params.compact;
  let id = params.id;
  let editing = false;
  let draft = null; // a new note that hasn't been saved yet
  let editor = null;
  let bar = null;
  let suggest = null;
  let rich = null;
  let dirty = false;
  // Which version of the note the editor matches (see editguard.js).
  const guard = editGuard();
  let saveState = '';
  let vvHandler = null;
  let focusWhenReady = false;
  let pager = null; // A4 pages (Scroll down or Next page); null while Endless

  const note = () => (id === 'new' ? draft : state.notes.get(id));

  async function loadRich() {
    if (!rich) rich = await import('../editor/rich.js');
    return rich;
  }

  function start() {
    if (id === 'new') {
      draft = newNote({
        region: params.region || null,
        inbox: !(params.region || params.notebook),
        notebook: params.notebook || null,
        section: params.section || null,
        parent: params.parent || null,
        type: params.type || 'note',
      });
      if (params.notebook) {
        const nb = state.notebooks.get(params.notebook);
        if (nb) { draft.region = nb.region; draft.inbox = false; draft.sealed = nb.sealed; }
      }
      if (params.parent) {
        const par = state.notes.get(params.parent);
        if (par) { draft.notebook = par.notebook; draft.section = par.section; draft.region = par.region; draft.inbox = par.inbox; draft.sealed = par.sealed; }
      }
      editing = true;
    }
    drawShell();
  }

  // ---------- Layout ----------
  function drawShell() {
    destroyEditor();
    if (!compact) enterNote();
    const n = note();
    if (!n) {
      el.innerHTML = `${html`<div class="${compact ? '' : 'page'}" style="${compact ? 'padding:24px' : ''}"><div class="empty"><p class="serif">This note isn’t here</p><p style="margin:0">It may have been deleted, or it’s sealed and locked.</p><a class="btn" href="#/today">Back to Today</a></div></div>`}`;
      return;
    }
    const wideBar = !compact && (isWide() || window.innerWidth >= 700);
    el.innerHTML = `${html`<div class="${compact ? 'note-panel' : 'page note-page'}" id="np">
      <div class="note-sticky" id="n-sticky">
      <div class="topbar note-top">
        ${compact
          ? html`<button type="button" class="icon-btn bare" data-act="close" aria-label="Close note">${icons.close()}</button>`
          : html`<button type="button" class="back" data-act="back">${icons.back()}Back</button>`}
        <span class="save-state" id="n-save" aria-live="polite"></span>
        <div class="top-actions">
          ${wideBar ? '' : html`<button type="button" class="icon-btn bare" data-act="h-undo" aria-label="Undo" data-keys="mod+z">${icons.undo()}</button><button type="button" class="icon-btn bare" data-act="h-redo" aria-label="Redo" data-keys="mod+shift+z">${icons.redo()}</button>`}
          ${compact ? '' : raw(focusButtonHtml())}
          ${compact ? '' : html`<button type="button" class="btn btn-sm btn-ghost cts-btn" data-act="contents" aria-label="Contents">${icons.lines({ size: 18 })}<span class="hide-sm">Contents</span></button>`}
          ${compact || n.daily || !wideBar ? '' : html`<button type="button" class="btn btn-sm btn-ghost pages-btn" data-act="pages" aria-label="Pages">${icons.pages({ size: 18 })}<span>Pages</span></button>`}
          <button type="button" class="icon-btn bare" data-act="link" aria-label="Link a note">${icons.link()}</button>
          ${compact ? html`<a class="icon-btn bare" href="#/note/${n.id}" aria-label="Open full note">${icons.external()}</a>` : ''}
          <button type="button" class="icon-btn bare" data-act="more" aria-label="More">${icons.more()}</button>
          <button type="button" class="btn btn-sm ${editing ? 'btn-primary' : ''}" id="n-edit" data-act="toggle-edit">${editing ? 'Done' : 'Edit'}</button>
        </div>
      </div>
      <div class="ink-bars note-bars"><div class="ink-tools" role="toolbar" aria-label="Writing tools" id="n-tools"></div><div class="ink-props" role="toolbar" aria-label="Text settings" id="n-fprops" hidden></div></div>
      </div>
      <article class="note">
        <div id="n-sheets" class="sheets">
        <div id="n-head"></div>
        <div id="n-figs" class="note-figs"></div>
        <div class="rich-host" id="n-rich"></div>
        <div id="n-tpl" class="tpl-row" hidden></div>
        </div>
        <section id="n-recs" class="note-recs" aria-label="Recordings" hidden></section>
        <div id="n-extra"></div>
        <div id="n-props" hidden></div>
        <div id="n-details"></div>
        <div id="n-conn"></div>
      </article>
    </div>
    <aside class="outline-panel" id="n-outline" aria-label="Outline" hidden></aside>`}`;
    tooltips(el.querySelector('.note-top'));
    bindTop();
    drawHead();
    drawProps();
    drawRecordings();
    drawFigures();
    drawExtra();
    drawDetails();
    drawConnections();
    mountEditor();
  }

  function bindTop() {
    const on = (sel, fn) => el.querySelectorAll(sel).forEach((b) => { b.onclick = (e) => fn(b, e); });
    on('[data-act=back]', async () => { await flush(); ctx.back(); });
    on('[data-act=close]', async () => { await flush(); ctx.navigate('#/map', { replace: true }); });
    on('[data-act=toggle-edit]', () => (editing ? stopEditing() : startEditing()));
    on('[data-act=contents]', async () => {
      if (!editor) return;
      const C = await import('./contents.js');
      const btn = $('[data-act=contents]', el);
      C.openContents(btn, { host: el, editor, note, flush: () => flush(), wide: isWide() || window.innerWidth >= 700, pager: () => pager });
    });
    on('[data-act=pages]', (b) => pagesPanel(b));
    on('[data-act=link]', () => linkTo());
    on('[data-act=focus]', () => toggleFocus());
    on('[data-act=h-undo]', () => { if (!editing) startEditing(); editor?.chain().focus().undo().run(); });
    on('[data-act=h-redo]', () => { if (!editing) startEditing(); editor?.chain().focus().redo().run(); });
    on('[data-act=more]', () => more());
  }

  function drawHead() {
    const n = note();
    const box = $('#n-head', el);
    if (!box || !n) return;
    const regions = state.config.regions;
    const r = regions.find((x) => x.id === n.region);
    const c = regionColors(n.inbox ? null : r);
    const nb = n.notebook ? state.notebooks.get(n.notebook) : null;
    const sec = nb?.sections.find((s) => s.id === n.section);
    const parent = n.parent ? state.notes.get(n.parent) : null;
    const sugg = n.inbox ? [...(n.suggestedRegion ? [regions.find((x) => x.id === n.suggestedRegion)].filter(Boolean) : []), ...guessRegions(n, regions)].filter((v, i, a) => a.indexOf(v) === i).slice(0, 2) : [];
    box.innerHTML = `${html`<div style="display:flex;flex-direction:column;gap:8px">
      <div class="note-meta">
        <span class="dot" style="background:${c.dot}"></span>
        <span class="region" style="color:${c.text}">${n.inbox ? 'Inbox' : r?.name || 'Unsorted'}</span>
        ${nb ? html`<a class="crumb" href="#/notebook/${nb.id}">${nb.title}${sec && nb.sections.length > 1 ? ` › ${sec.name}` : ''}</a>` : ''}
        ${parent ? html`<a class="crumb" href="#/note/${parent.id}">${icons.sub({ size: 14 })}${displayTitle(parent)}</a>` : ''}
        <span class="muted">${n.daily ? 'Daily note' : typeName(n.type)}, ${fmtDate(n.createdAt, { year: 'always' })}</span>
        ${n.sealed ? html`<span class="muted" style="display:inline-flex;align-items:center;gap:4px">${icons.lock()}Sealed</span>` : ''}
      </div>
      ${editing
        ? html`<label class="sr-only" for="n-title">Title</label><textarea id="n-title" class="title-input note-title" rows="1" placeholder="Title" enterkeyhint="next">${n.title}</textarea>`
        : html`<h1 class="note-title ${compact ? '' : 'tap-edit'}" ${compact ? '' : raw('role="button" tabindex="0" aria-label="Edit the title"')}>${displayTitle(n)}</h1>`}
    </div>
    ${n.inbox && !editing ? html`<div class="file-in"><span>File in</span>
      ${sugg.map((x) => html`<button type="button" class="chip sm" data-file-in="${x.id}"><span class="dot" style="background:${regionColors(x).dot}"></span>${x.name}</button>`)}
      <button type="button" class="chip sm" data-act="file-other">${sugg.length ? 'Other…' : 'Choose a region…'}</button>
      <button type="button" class="chip sm" data-act="to-notebook">${icons.notebooks({ size: 14 })}Notebook…</button></div>` : ''}
    ${n.sealSuggested && !n.sealed && !editing ? html`<div class="seal-box"><span class="flag">This looks personal. Consider sealing it.</span><button type="button" class="btn btn-sm" data-act="seal">Seal</button></div>` : ''}`}`;
    const t = $('#n-title', box);
    if (t) {
      // Same height as the title shown while reading, so the text below doesn't shift.
      const fit = () => { t.style.height = 'auto'; const lh = parseFloat(getComputedStyle(t).lineHeight) || 36; t.style.height = `${Math.max(1, Math.round(t.scrollHeight / lh)) * lh}px`; };
      requestAnimationFrame(fit);
      t.addEventListener('input', () => { fit(); markDirty(); });
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (editor) { editor.view.focus(); editor.commands.focus('start'); } else { focusWhenReady = true; t.blur(); }
      });
    }
    // Tap the title while reading to change it.
    const h = box.querySelector('h1.tap-edit');
    if (h) {
      h.onclick = () => startEditing(undefined, { title: true });
      h.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startEditing(undefined, { title: true }); } };
    }
    box.querySelectorAll('[data-file-in]').forEach((b) => { b.onclick = async () => { await V.fileNote(n.id, b.dataset.fileIn); toast('Filed'); }; });
    const fo = box.querySelector('[data-act=file-other]');
    if (fo) fo.onclick = async () => { const rid = await regionPicker({ allowInbox: false }); if (rid) { await V.fileNote(n.id, rid); toast('Filed'); } };
    const tn = box.querySelector('[data-act=to-notebook]');
    if (tn) tn.onclick = () => moveToNotebook();
    const sb = box.querySelector('[data-act=seal]');
    if (sb) sb.onclick = () => seal(true);
  }

  function drawFigures() {
    const n = note();
    const box = $('#n-figs', el);
    if (!box || !n) return;
    box.innerHTML = `${html`${n.files.map((f, i) => html`<figure class="note-figure">
      <img data-file="${f.id}" alt="${f.ocr ? `Image ${i + 1}: ${f.ocr.slice(0, 120)}` : `Image ${i + 1}`}">
      ${editing ? html`<button type="button" class="btn btn-sm btn-ghost" data-rm="${f.id}" style="align-self:flex-start">${icons.trash({ size: 16 })}Remove image</button>`
        : f.ocrStatus === 'pending' ? html`<span class="ocr-status">${icons.spinner()}Reading text…</span>`
        : f.ocr ? html`<details class="ocr"><summary><span class="ocr-status ok">${icons.check()}Text found</span><span>Show text</span></summary><pre>${f.ocr}</pre></details>`
        : html`<span class="ocr-status">${f.ocrStatus === 'error' ? 'Couldn’t read text.' : 'No text found.'} <button type="button" class="link-btn" data-ocr="${f.id}">Try again</button></span>`}
    </figure>`)}`}`;
    box.querySelectorAll('img[data-file]').forEach(async (img) => {
      const url = await V.fileURL(img.dataset.file);
      if (url) img.src = url;
      else img.replaceWith(Object.assign(document.createElement('div'), { className: 'ph', textContent: 'Image still downloading' }));
    });
    box.querySelectorAll('[data-ocr]').forEach((b) => { b.onclick = () => rerunOcr(n.id, b.dataset.ocr); });
    box.querySelectorAll('[data-rm]').forEach((b) => {
      b.onclick = async () => {
        const ok = await confirmSheet({ title: 'Remove this image?', confirm: 'Remove', danger: true });
        if (!ok) return;
        const cur = note();
        const next = { ...cur, files: cur.files.filter((f) => f.id !== b.dataset.rm) };
        if (id === 'new') draft = next; else await V.saveNote(next);
        await V.deleteFile(b.dataset.rm);
        drawFigures();
      };
    });
  }

  function drawExtra() {
    const n = note();
    const box = $('#n-extra', el);
    if (!box || !n) return;
    box.innerHTML = editing ? '' : `${html`
      ${n.tags.length ? html`<div class="chips">${n.tags.map((t) => html`<span class="chip static">${t}</span>`)}</div>` : ''}
      ${n.url ? html`<p class="note-link">${icons.link({ size: 18 })}<a href="${n.url}" target="_blank" rel="noopener noreferrer">${n.url}</a></p>` : ''}
      ${n.chat ? html`<p class="note-link muted">${icons.chats({ size: 18 })}${SOURCE_LABEL.chat}: ${n.chat.url ? html`<a href="${n.chat.url}" target="_blank" rel="noopener noreferrer">${n.chat.title || 'open chat'}</a>` : n.chat.title}</p>` : ''}`}`;
  }

  function drawDetails() {
    drawTemplates();
    const n = note();
    const box = $('#n-details', el);
    if (!box || !n) return;
    if (!editing) { box.innerHTML = ''; return; }
    const regions = state.config.regions;
    const sealedMode = V.sealedState();
    box.innerHTML = `${html`<details class="note-details">
      <summary>Details: region, type, keywords, link, images</summary>
      <div class="details-body">
        ${n.notebook ? html`<p class="hint">In the notebook ${state.notebooks.get(n.notebook)?.title || ''}. Its region comes from the notebook.</p>` : html`<div class="row2">
          <div class="field"><label for="e-region">Region</label><select id="e-region">
            <option value="" ${n.inbox ? raw('selected') : ''}>Inbox (sort later)</option>
            ${regions.map((r) => html`<option value="${r.id}" ${!n.inbox && n.region === r.id ? raw('selected') : ''}>${r.name}</option>`)}
          </select></div>
          <div class="field"><label for="e-type">Type</label><select id="e-type">
            ${NOTE_TYPES.map((t) => html`<option value="${t.id}" ${n.type === t.id ? raw('selected') : ''}>${t.name}</option>`)}
          </select></div>
        </div>`}
        <div class="field"><label for="e-tags">Keywords</label><input id="e-tags" type="text" placeholder="Extra words search finds this note by, with commas between" value="${n.tags.join(', ')}" autocapitalize="off"></div>
        <div class="field"><label for="e-url">Link</label><input id="e-url" type="url" placeholder="https://" value="${n.url || ''}" autocapitalize="off" autocorrect="off"></div>
        <label class="btn btn-sm" style="align-self:flex-start">${icons.image({ size: 18 })}Add images above the text<input type="file" accept="image/*" multiple class="sr-only" id="e-add"></label>
        ${sealedMode === 'none'
          ? html`<p class="hint">To keep a note out of anything shared with Claude, set up sealed notes in Settings.</p>`
          : html`<label class="check"><input type="checkbox" id="e-sealed" ${n.sealed ? raw('checked') : ''}> Seal this note (never shared, needs your second passphrase)</label>`}
      </div>
    </details>`}`;
    const reg = $('#e-region', box);
    if (reg) reg.onchange = () => { patch({ region: reg.value || null, inbox: !reg.value, suggestedRegion: reg.value ? null : note().suggestedRegion }); };
    const typ = $('#e-type', box);
    if (typ) {
      typ.onchange = () => {
        patch({ type: typ.value });
        const t = TEMPLATES[typ.value];
        if (t && editor && !docPlainText(editor.getJSON()).trim()) editor.commands.setContent(rich.mdToDoc(t), true);
      };
    }
    $('#e-tags', box).onchange = (e) => patch({ tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) });
    $('#e-url', box).onchange = (e) => patch({ url: e.target.value.trim() || null });
    $('#e-add', box).onchange = async (e) => {
      const list = [...e.target.files];
      e.target.value = '';
      const cur = note();
      const files = [...cur.files];
      for (const f of list) {
        try {
          const img = await compressImage(f);
          const fid = await V.addFile(img.bytes, { sealed: cur.sealed });
          files.push({ id: fid, w: img.w, h: img.h, type: img.type, ocr: '', ocrStatus: 'pending', ocrBy: V.state.deviceId });
        } catch { toast(`Couldn’t add ${f.name || 'that image'}.`); }
      }
      await patch({ files }, { force: true });
      ctx.runOcr();
      drawFigures();
    };
    const sealBox = $('#e-sealed', box);
    if (sealBox) sealBox.onchange = async () => { await flush(true); const ok = await seal(sealBox.checked); if (!ok) sealBox.checked = !sealBox.checked; };
  }

  async function patch(fields, { force = false } = {}) {
    if (id === 'new') {
      draft = { ...draft, ...fields };
      if (force) await persist(true);
      return;
    }
    const cur = state.notes.get(id);
    if (!cur) return;
    await V.saveNote({ ...cur, ...fields });
    setSave('Saved');
  }

  // ---------- Properties (when its notebook section is a table) ----------
  let fieldsOpen = false;
  function drawProps() {
    const box = $('#n-props', el);
    const n = note();
    if (!box || !n) return;
    const nb = n.notebook ? state.notebooks.get(n.notebook) : null;
    const fields = nb?.sections.find((s) => s.id === n.section)?.fields || [];
    if (!fields.length || id === 'new') { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    // Folded away below the text, so they never sit between the title and
    // what you're writing. The summary shows what's filled in.
    const filled = fields.filter((f) => fmtVal(f, n.props[f.id]));
    const summary = filled.length
      ? `${filled.slice(0, 3).map((f) => `${f.name}: ${fmtVal(f, n.props[f.id])}`).join('\u2002·\u2002')}${filled.length > 3 ? ' …' : ''}`
      : fields.map((f) => f.name).join(', ');
    box.innerHTML = `${html`<details class="note-details note-fields" ${fieldsOpen ? raw('open') : ''}>
      <summary><span class="nf-k">Fields</span><span class="nf-v">${summary}</span>${icons.chevron({ size: 16 })}</summary>
      <dl class="note-props">${fields.map((f) => html`<dt>${f.name}</dt><dd><button type="button" class="tv-cell" data-prop="${f.id}" aria-label="${f.name}: ${fmtVal(f, n.props[f.id]) || 'empty'}. Edit">${valHtml(f, n.props[f.id])}</button></dd>`)}</dl>
    </details>`}`;
    const det = box.querySelector('details');
    det.ontoggle = () => { fieldsOpen = det.open; };
    box.querySelectorAll('[data-prop]').forEach((b) => {
      b.onclick = () => {
        const cur = note();
        const E = makeEditors(cur.notebook, cur.section);
        E.editCell(b, cur, fields.find((f) => f.id === b.dataset.prop));
      };
    });
  }

  // ---------- Recordings ----------
  let player = null;
  let shownSig = '';
  const recSig = (n) => JSON.stringify((n?.recordings || []).map((r) => [r.id, !!r.transcript]));
  function drawRecordings() {
    const box = $('#n-recs', el);
    const n = note();
    shownSig = recSig(n);
    if (!box || !n) return;
    if (!n.recordings?.length || id === 'new') { player?.destroy(); player = null; box.hidden = true; return; }
    box.hidden = false;
    if (!player) {
      box.innerHTML = `${html`<h2 class="section-title">${icons.headphones({ size: 16 })}Recordings</h2><div class="rec-player"></div>`}`;
      player = mountPlayer(box.querySelector('.rec-player'), id, { index: n.recordings.length - 1, compact: true });
    } else player.refresh();
  }

  async function record() {
    const { startRecording, stopRecording, isRecording } = await import('../recorder.js');
    if (isRecording()) { stopRecording(); return; }
    if (id === 'new') { await persist(true); if (id === 'new') { toast('Write a title or something first, then record.'); return; } }
    const nid = id;
    const b = el.querySelector('[data-act=record]');
    b?.setAttribute('aria-pressed', 'true');
    const rec = await startRecording({ sealed: !!note()?.sealed, label: displayTitle(note()) });
    b?.setAttribute('aria-pressed', 'false');
    if (!rec) return;
    const cur = state.notes.get(nid);
    if (!cur) { V.deleteFile(rec.fileId).catch(() => {}); return; }
    await V.saveNote({ ...cur, recordings: [...(cur.recordings || []), rec] });
    toast('Recording saved');
    if (nid === id) { player?.destroy(); player = null; drawRecordings(); }
  }

  // ---------- Connections ----------
  function drawConnections() {
    const n = note();
    const box = $('#n-conn', el);
    if (!box || !n) return;
    if (editing || id === 'new') { box.innerHTML = ''; return; }
    const regions = state.config.regions;
    const dot = (o) => regionColors(o.inbox ? null : regions.find((x) => x.id === o.region)).dot;
    const href = (o) => (compact ? `#/map?note=${o.id}` : `#/note/${o.id}`);
    const linked = linkedWith(n);
    const ment = mentions(n);
    const rel = related(n);
    const kids = subNotes(n);
    const suggestions = n.suggested.filter((s) => state.notes.has(s.id) && !n.links.includes(s.id));
    const incoming = [...state.notes.values()].filter((o) => o.id !== n.id && o.suggested.some((s) => s.id === n.id) && !o.links.includes(n.id) && !suggestions.some((s) => s.id === o.id));
    const sugg = [...suggestions.map((s) => ({ other: state.notes.get(s.id), reason: s.reason })), ...incoming.map((o) => ({ other: o, reason: o.suggested.find((s) => s.id === n.id)?.reason }))];
    box.innerHTML = `${html`<section class="connections" aria-labelledby="conn-h">
      <h2 id="conn-h" class="conn-title">Connections</h2>
      ${raw(miniMapHtml(n.id, { href: (x) => href({ id: x }), wide: !compact && isWide() }))}
      ${kids.length || n.notebook ? html`<div class="conn-group"><h3><span class="kind-line" style="--k:var(--c-sub)"></span>Sub-notes${kids.length ? html` <span class="count">${kids.length}</span>` : ''}</h3>
        <ul class="links-list">${kids.map((k) => html`<li><a href="${href(k)}">${icons.sub({ size: 16 })}<span style="flex:1;min-width:0">${displayTitle(k)}</span><span class="rn">${kindName(k)}</span></a></li>`)}</ul>
        <div class="btn-row"><button type="button" class="btn btn-sm" data-sub="note">${icons.plus({ size: 16 })}Typed sub-note</button><button type="button" class="btn btn-sm" data-sub="ink">${icons.pen({ size: 16 })}Handwritten sub-note</button></div></div>` : ''}
      ${linked.length ? html`<div class="conn-group"><h3><span class="kind-line" style="--k:var(--c-link)"></span>Linked <span class="count">${linked.length}</span></h3>
        <ul class="links-list k-link">${linked.map(({ note: o, explicit, context }) => html`<li><a href="${href(o)}"><span class="dot" style="background:${dot(o)}"></span><span style="flex:1;min-width:0"><span class="lt">${displayTitle(o)}</span>${context ? html`<span class="ctx">…${context.slice(0, 110)}</span>` : ''}</span></a>
          ${isWide() ? html`<button type="button" class="btn btn-sm btn-ghost" data-beside="${o.id}" aria-label="Open ${displayTitle(o)} beside this note">Beside</button>` : ''}${explicit ? html`<button type="button" class="icon-btn bare" data-unlink="${o.id}" aria-label="Unlink ${displayTitle(o)}">${icons.close({ size: 16 })}</button>` : ''}</li>`)}</ul></div>` : ''}
      ${ment.length ? html`<div class="conn-group"><h3>Mentioned, not linked</h3>
        <ul class="links-list">${ment.map((m) => html`<li><a href="${href(m.note)}"><span class="dot" style="background:${dot(m.note)}"></span><span style="flex:1;min-width:0"><span class="lt">${displayTitle(m.note)}</span><span class="ctx">…${m.before}<mark>${m.match}</mark>${m.after}…</span></span></a>
          <button type="button" class="btn btn-sm" data-accept="${m.note.id}">Link</button></li>`)}</ul></div>` : ''}
      ${rel.length ? html`<div class="conn-group"><h3><span class="kind-line dash" style="--k:var(--c-related)"></span>Related, found on this device</h3>
        <ul class="links-list">${rel.map((x) => html`<li><a href="${href(x.note)}"><span class="dot" style="background:${dot(x.note)}"></span><span style="flex:1;min-width:0"><span class="lt">${displayTitle(x.note)}</span><span class="ctx">${x.meaning ? 'Close in meaning' : `Shares: ${x.shared.join(', ')}`}</span></span></a>
          ${isWide() ? html`<button type="button" class="btn btn-sm btn-ghost" data-beside="${x.note.id}" aria-label="Open ${displayTitle(x.note)} beside this note">Beside</button>` : ''}<button type="button" class="btn btn-sm" data-accept="${x.note.id}">Link</button></li>`)}</ul>
        <p class="hint">Worked out on this device. Nothing is sent anywhere.</p></div>` : ''}
      ${sugg.map(({ other, reason }) => html`<div class="suggest" aria-label="Suggested link">
        <span class="flag">Suggested link</span>
        <p class="title">${displayTitle(other)}</p>
        ${reason ? html`<p class="hint">${reason}</p>` : ''}
        <div class="actions"><button type="button" class="btn btn-sm btn-primary" style="min-height:40px;font-size:15px" data-accept="${other.id}">Link</button><button type="button" class="btn btn-sm btn-ghost" data-dismiss="${other.id}">Dismiss</button></div>
      </div>`)}
      ${!linked.length && !ment.length && !rel.length && !sugg.length && !kids.length && !n.notebook ? html`<p class="hint">No connections yet. Link a note with [[ while editing, or with the link button.</p>` : ''}
      <button type="button" class="conn-history" data-act="history">${icons.history({ size: 18 })}<span>Version history</span><span class="muted">${n.editedOn ? `Edited on ${n.editedOn}, ` : ''}${fmtDate(n.updatedAt)} ${fmtTime(n.updatedAt)}</span></button>
    </section>`}`;
    const on = (sel, fn) => box.querySelectorAll(sel).forEach((b) => { b.onclick = () => fn(b); });
    on('[data-unlink]', async (b) => { await V.unlinkNotes(n.id, b.dataset.unlink); });
    on('[data-accept]', async (b) => { await V.linkNotes(n.id, b.dataset.accept); toast('Linked'); });
    on('[data-dismiss]', async (b) => { await V.dismissSuggestion(n.id, b.dataset.dismiss); });
    on('[data-sub]', (b) => ctx.navigate(`#/note/new?parent=${n.id}${b.dataset.sub === 'ink' ? '&kind=ink' : ''}`));
    on('[data-act=history]', async () => { const { openHistory } = await import('./history.js'); openHistory(n, ctx); });
  }

  // ---------- Editor ----------
  async function mountEditor() {
    const n = note();
    const host = $('#n-rich', el);
    if (!host || !n) return;
    const R = await loadRich();
    if (note() !== n && id !== 'new') return; // moved on while loading
    if (!$('#n-rich', el)) return;
    editor = R.createRichEditor(host, {
      doc: R.noteDoc(n),
      editable: editing,
      font: n.font,
      placeholder: n.files.length ? 'Add your own words' : 'Write, or type / for headings, lists, labels and more',
      onChange: () => { markDirty(); drawTemplates(); },
      onOpenLink: (title) => openLinkedTitle(title, note(), ctx.navigate),
      pickLabel: (cb) => labelPicker(host, { title: 'Callout label' }).then(cb),
      pickDate: (cur, cb) => datePicker(host, cur).then((d) => cb(d === undefined ? undefined : d)),
      images: { sealed: () => !!note()?.sealed },
    });
    guard.mark(n, editor.getJSON());
    // The default text from when this note was made; a note with its own font keeps it.
    applyTextDefaults(textFor(n, state.config), host);
    if (n.font) host.style.setProperty('--note-font', R.fontCss(n.font)); else host.style.removeProperty('--note-font');
    // Tap the text while reading to start editing there.
    editor.view.dom.addEventListener('click', (e) => {
      if (editing || compact) return;
      if (e.target.closest('a, button, input, label, .wikilink, .due-chip, .callout-label')) return;
      // A tap in the margin or between lines still lands on the nearest text
      // (it used to put the cursor at the very end of the note).
      const r = editor.view.dom.getBoundingClientRect();
      const left = Math.min(Math.max(e.clientX, r.left + 2), r.right - 2);
      const pos = editor.view.posAtCoords({ left, top: e.clientY }) || editor.view.posAtCoords({ left: r.left + 2, top: e.clientY });
      // Keep the tapped words where they are on screen while editing starts
      // (the title and the parts above the text change as it does).
      const block = e.target.closest('.ProseMirror > *') || e.target;
      startEditing(pos?.pos, { anchor: { el: block, top: block.getBoundingClientRect().top } });
    });
    setupBar();
    drawTemplates();
    if (editing) {
      document.body.classList.add('editing');
      if (focusWhenReady) { focusWhenReady = false; editor.commands.focus('start'); } else if (id === 'new' && !n.title) setTimeout(() => { if (!editor?.isFocused && !$('#n-title', el)?.value) $('#n-title', el)?.focus(); }, 50);
    }
    drawOutline();
    await applyPageMode();
    restorePlace();
  }

  // ---------- Where you were reading ----------
  // Each typed note opens where you left it on this device (the app can be
  // reloaded while it's away: locking, or iPadOS freeing memory). Kept as the
  // top block on screen and how far it was scrolled, or the page in Next page.
  const PLACE_KEY = 'sb-note-place';
  const places = () => { try { return JSON.parse(localStorage.getItem(PLACE_KEY)) || {}; } catch { return {}; } };
  const topLine = (sc) => {
    const top = sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top;
    return Math.max(top, $('#n-sticky', el)?.getBoundingClientRect().bottom || 0);
  };
  // Don't trust the layout while the app is away or the window is changing
  // size: iPadOS redraws a hidden app at other sizes (its app-switcher
  // pictures), and a notebook hides its note on a narrow window. A place
  // saved then would be the top of the note.
  let quietUntil = 0;
  const laidOut = () => document.visibilityState === 'visible' && !!editor && editor.view.dom.getClientRects().length > 0 && editor.view.dom.offsetHeight > 0;
  function savePlace({ force = false } = {}) {
    if (!editor || id === 'new' || compact || !el.isConnected) return;
    if (!force && (Date.now() < quietUntil || !laidOut())) return;
    const dom = editor.view.dom;
    if (!dom.getClientRects().length) return;
    const sc = scrollBox(dom);
    const line = topLine(sc);
    const kids = [...dom.children].filter((k) => k.getBoundingClientRect().height > 0);
    if (!kids.length) return;
    let i = kids.findIndex((k) => k.getBoundingClientRect().bottom > line + 1);
    if (i < 0) i = kids.length - 1;
    const scrolled = sc === document.scrollingElement ? window.scrollY : sc.scrollTop;
    const place = { b: [...dom.children].indexOf(kids[i]), off: Math.round(kids[i].getBoundingClientRect().top - line), top: scrolled < 40, p: pager?.mode === 'next' ? pager.current() : null };
    // Sealed notes leave no trace outside the encrypted store: no place kept.
    keepRecent(PLACE_KEY, id, note()?.sealed ? null : place);
  }
  // Put the note back at its saved place.
  function applyPlace() {
    const p = places()[id];
    if (!p || !editor || !laidOut()) return;
    if (p.p != null && pager?.mode === 'next') { if (pager.current() !== p.p) pager.goTo(p.p, { caret: false }); return; }
    if (p.top) return;
    const b = editor.view.dom.children[p.b];
    if (!b) return;
    const sc = scrollBox(b);
    const d = b.getBoundingClientRect().top - topLine(sc) - p.off;
    if (Math.abs(d) < 1) return;
    if (sc === document.scrollingElement) window.scrollBy(0, d); else sc.scrollTop += d;
  }
  let placeTimer = null;
  const onAnyScroll = () => { clearTimeout(placeTimer); placeTimer = setTimeout(savePlace, 300); };
  // Away and back, or the window changed size (turning the iPad, Split View):
  // stay on the lines you were reading.
  let settleTimers = [];
  const settle = () => {
    quietUntil = Date.now() + 1200;
    clearTimeout(placeTimer);
    settleTimers.forEach(clearTimeout);
    if (editing || id === 'new' || compact) return;
    settleTimers = [80, 350, 900].map((ms) => setTimeout(() => { if (!editing) applyPlace(); }, ms));
  };
  const onHide = () => {
    if (document.visibilityState === 'hidden') {
      flush(); // words typed in the last moment: save now, so they sync as the app goes
      if (Date.now() >= quietUntil) savePlace({ force: true });
      quietUntil = Infinity;
    } else settle();
  };
  const onWinResize = () => settle();
  // You touched or scrolled yourself: from here on, where you go is the place.
  const onUser = () => { if (quietUntil !== Infinity) { quietUntil = 0; settleTimers.forEach(clearTimeout); } };
  const USER_EVS = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
  USER_EVS.forEach((t) => window.addEventListener(t, onUser, { capture: true, passive: true }));
  document.addEventListener('scroll', onAnyScroll, { capture: true, passive: true });
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('resize', onWinResize);
  let restoredFor = null;
  function restorePlace() {
    if (!editor || id === 'new' || compact || restoredFor === id || editing) return;
    restoredFor = id;
    const p = places()[id];
    if (!p || (p.top && p.p == null)) return;
    // After the pages are laid out (one frame), and again while the parts above
    // settle (title, pictures, fonts), until you touch or scroll yourself.
    let touched = false;
    const mine = () => { touched = true; };
    const evs = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
    evs.forEach((t) => window.addEventListener(t, mine, { capture: true, passive: true, once: true }));
    const forId = id;
    quietUntil = Math.max(quietUntil === Infinity ? 0 : quietUntil, Date.now() + 2000);
    const again = () => { if (!touched && !editing && restoredFor === forId && id === forId) applyPlace(); };
    requestAnimationFrame(() => requestAnimationFrame(again));
    for (const ms of [200, 500, 1000, 1800]) setTimeout(again, ms);
    setTimeout(() => evs.forEach((t) => window.removeEventListener(t, mine, { capture: true })), 2000);
  }

  // ---------- Pages ----------
  // Endless (one long page, as always), or A4 pages: Scroll down or Next
  // page. Just this note. Not in the map's panel or for daily notes.
  const canPage = () => !compact && !note()?.daily;
  const pageModeOf = (n) => (canPage() && n?.kind === 'note' && (n.pageMode === 'down' || n.pageMode === 'next') ? n.pageMode : 'endless');

  async function applyPageMode() {
    const n = note();
    const wrap = $('#n-sheets', el);
    const ed = editor;
    if (!ed || !wrap || !n) return;
    wrap.dataset.paper = n.paperColor || 'white';
    const m = pageModeOf(n);
    // Endless: one long sheet in the chosen colour (none chosen: as before).
    wrap.classList.toggle('np-on', m === 'endless' && !!n.paperColor);
    if (m === 'endless') { pager?.destroy(); pager = null; return; }
    if (pager) { pager.setMode(m); return; }
    const P = await import('../editor/pages.js');
    if (editor !== ed || $('#n-sheets', el) !== wrap) return;
    if (pager) { pager.setMode(pageModeOf(note())); return; }
    if (pageModeOf(note()) === 'endless') return;
    pager = P.mountPager(ed, wrap, { mode: pageModeOf(note()), host: el, noteId: () => id });
    wrap.pager = pager;
  }

  async function setPageMode(m) {
    const pageMode = m === 'endless' ? null : m;
    if (id === 'new') {
      await persist(true);
      if (id === 'new') { draft = { ...draft, pageMode }; applyPageMode(); return; }
    }
    await flush();
    const cur = state.notes.get(id);
    if (!cur || (cur.pageMode || null) === pageMode) return;
    // A view choice: the note keeps its place in lists (they sort by when it was last changed).
    await V.saveNote({ ...cur, pageMode }, { touch: false });
    applyPageMode();
  }

  // The colour of the pages (White, Ivory or Dark). Just this note.
  async function setPaper(c) {
    const paperColor = c;
    if (id === 'new') {
      await persist(true);
      if (id === 'new') { draft = { ...draft, paperColor }; applyPageMode(); return; }
    }
    await flush();
    const cur = state.notes.get(id);
    if (!cur || (cur.paperColor || null) === paperColor) return;
    await V.saveNote({ ...cur, paperColor }, { touch: false });
    applyPageMode();
  }

  // A new page at the cursor (while reading: at the end). An endless note
  // starts showing as pages, so you can see the new page.
  async function addPageHere() {
    if (!editor || !canPage()) return;
    if (!editing) startEditing();
    editor.chain().focus().addPageBreak().run();
    if (pageModeOf(note()) === 'endless') {
      await setPageMode('down');
      toast('New page added. This note now shows as pages; change it in Pages.');
    }
  }

  async function pagesPanel(anchor) {
    const n = note();
    if (!n || !canPage()) return;
    const P = await import('../editor/pages.js');
    const now = pageModeOf(n);
    const paper = n.paperColor || (now === 'endless' ? '' : 'white');
    const wide = !!anchor && (isWide() || window.innerWidth >= 700);
    const body = `${html`<div class="pp-head"><h2>Pages</h2></div>
      <h3 class="pp-sub" id="pp-how">How pages show</h3>
      <div class="chips" role="radiogroup" aria-labelledby="pp-how">${P.PAGE_MODES.map((o) => html`<button type="button" class="chip" role="radio" aria-checked="${o.id === now ? 'true' : 'false'}" aria-pressed="${o.id === now ? 'true' : 'false'}" data-how="${o.id}">${o.name}</button>`)}</div>
      <p class="hint pp-mode">${P.PAGE_MODES.find((o) => o.id === now)?.hint || ''}</p>
      ${html`<h3 class="pp-sub" id="pp-paper">Paper colour</h3>
      <div class="chips" role="radiogroup" aria-labelledby="pp-paper">${PAPER_COLORS.map((c) => html`<button type="button" class="chip" role="radio" aria-checked="${c.id === paper ? 'true' : 'false'}" aria-pressed="${c.id === paper ? 'true' : 'false'}" data-pcol="${c.id}"><span class="dot lg" style="background:${c.bg};border:1px solid var(--field)"></span>${c.name}</button>`)}</div>
      ${isDarkUI() ? html`<p class="hint">In dark mode pages show dark; this colour shows in light mode${now === 'endless' ? '' : ' and in PDFs'}.</p>` : ''}`}
      <button type="button" class="btn btn-sm pp-add" data-addpage>${icons.plus({ size: 16 })}Add page here</button>
      <p class="hint">Just this note. Text flows onto the next page by itself; Add page starts a new page at the cursor. Printing and PDF export use the same pages.</p>`}`;
    const box = wide ? popover(anchor, body, { label: 'Pages', width: 340, cls: 'pp-pop' }) : openSheet(body, { label: 'Pages' });
    box.el.classList.add('pp-panel');
    box.el.querySelectorAll('[data-how]').forEach((b) => { b.onclick = async () => { box.close(); await setPageMode(b.dataset.how); }; });
    box.el.querySelectorAll('[data-pcol]').forEach((b) => { b.onclick = async () => { box.close(); await setPaper(b.dataset.pcol); }; });
    box.el.querySelector('[data-addpage]').onclick = () => { box.close(); addPageHere(); };
  }

  // The toolbar is always there (reading or editing), so nothing jumps when
  // you start typing; using it starts editing.
  let barFor = null;
  function setupBar() {
    const tools = $('#n-tools', el);
    const props = $('#n-fprops', el);
    if (!tools || !props || !editor || barFor === editor) return;
    barFor = editor;
    const ed = editor;
    const wide = !compact && (isWide() || window.innerWidth >= 700);
    Promise.all([import('../editor/toolbar.js'), import('../editor/inkdraw.js'), import('../theme.js')]).then(([T, D, TH]) => {
      if (editor !== ed) return;
      bar = T.mountNoteBars(tools, props, editor, {
        wide,
        hideKeyboard: !isWide(),
        dark: () => TH.isDarkUI(),
        tone: D.darkInk,
        ensureEditing: () => { if (!editing) startEditing(); },
        onRecord: () => record(),
        onHideKeyboard: () => {},
        sealed: () => !!note()?.sealed,
        noteFont: () => note()?.font || textFor(note(), state.config).font,
        baseSize: () => textFor(note(), state.config).size,
        setNoteFont: (f) => { patch({ font: f }); $('#n-rich', el)?.style.setProperty('--note-font', rich.fontCss(f)); },
        addPage: canPage() ? () => addPageHere() : null,
      });
      suggest = T.attachSuggest(editor, { noteId: () => id, sealed: () => !!note()?.sealed, addPage: canPage() ? () => addPageHere() : null });
      const sticky = $('#n-sticky', el);
      if (sticky) vvHandler = T.pinTop(sticky);
    });
  }

  function teardownBar() {
    bar?.destroy();
    bar = null;
    barFor = null;
    suggest?.close();
    suggest = null;
    document.body.classList.remove('editing');
    vvHandler?.();
    vvHandler = null;
  }

  // A picture pasted while reading (nothing focused): start editing and add it at
  // the end. While typing, the editor takes the paste itself, at the cursor.
  const onPaste = async (e) => {
    if (compact || !editor || !el.isConnected || document.querySelector('.overlay')) return;
    if (isTypingTarget(e.target)) return;
    // Side by side: only the side you last touched.
    const pane = el.closest('.split-pane');
    if (pane && !pane.classList.contains('active')) return;
    const files = imagesIn(e.clipboardData);
    if (!files.length) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!editing) startEditing();
    const R = await loadRich();
    await R.insertImageFiles(editor, files, { sealed: !!note()?.sealed, pos: editor.state.doc.content.size });
  };
  document.addEventListener('paste', onPaste, true);

  function destroyEditor() {
    player?.destroy();
    player = null;
    pager?.destroy();
    pager = null;
    teardownBar();
    editor?.destroy();
    editor = null;
  }

  function drawOutline() {
    const box = $('#n-outline', el);
    if (!box || !editor || compact) return;
    const doc = editor.getJSON();
    const heads = docOutline(doc);
    const labs = docLabels(doc);
    // Inside a notebook or side-by-side pane the Outline panel is hidden, so
    // the page must not make room for it.
    const inPane = !!el.closest('.nb-pane, .split-pane');
    const wide = window.matchMedia('(min-width: 1180px)').matches && !inPane;
    if (!wide || (heads.length < 2 && !labs.length)) { box.hidden = true; el.querySelector('#np')?.classList.remove('with-outline'); return; }
    box.hidden = false;
    el.querySelector('#np')?.classList.add('with-outline');
    const lm = labelMap(state.config);
    const counts = new Map();
    for (const l of labs) counts.set(l.l, (counts.get(l.l) || 0) + 1);
    box.innerHTML = `${html`${heads.length >= 2 ? html`<h2>Outline</h2><ul class="outline-list">${heads.map((h) => html`<li class="lv${h.level}"><button type="button" data-h="${h.index}">${h.text || 'Untitled'}</button></li>`)}</ul>` : ''}
      ${counts.size ? html`<h2>Labels in this note</h2><ul class="outline-labels">${[...counts].map(([l, c]) => html`<li><a href="#/labels?l=${encodeURIComponent(l)}">${raw(labelChipHtml(lm.get(l) || { name: l }, 0.55))}<span class="count">${c}</span></a></li>`)}</ul>` : ''}`}`;
    box.querySelectorAll('[data-h]').forEach((b) => {
      b.onclick = () => {
        const hs = editor.view.dom.querySelectorAll('h1, h2, h3');
        const h = hs[Number(b.dataset.h)];
        pager?.reveal(h);
        h?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    });
  }
  const outlineSoon = debounce(drawOutline, 600);

  // ---------- Editing and saving ----------
  function startEditing(pos, { title = false, anchor = null } = {}) {
    if (editing) return;
    editing = true;
    editor?.setEditable(true);
    $('#n-edit', el).textContent = 'Done';
    $('#n-edit', el).classList.add('btn-primary');
    drawHead();
    drawFigures();
    drawExtra();
    drawDetails();
    drawConnections();
    setupBar();
    // On phones the second row of tools appears now: keep the words where
    // they were (scroll by what it added, with room at the end if needed).
    const rich = $('#n-rich', el);
    const before = rich?.getBoundingClientRect().top;
    document.body.classList.add('editing');
    if (rich && !anchor && !title) {
      const d = rich.getBoundingClientRect().top - before;
      if (d > 0.5) scrollKeep(rich, d);
    }
    const t = title && $('#n-title', el);
    if (t) {
      t.focus();
      t.setSelectionRange(t.value.length, t.value.length);
    } else if (editor) {
      if (typeof pos === 'number') editor.chain().setTextSelection(pos).focus(null, { scrollIntoView: !anchor }).run();
      else editor.commands.focus('end');
    }
    if (anchor?.el?.isConnected) {
      const keep = () => {
        if (!anchor.el.isConnected) return;
        const d = anchor.el.getBoundingClientRect().top - anchor.top;
        if (Math.abs(d) < 1) return;
        scrollKeep(anchor.el, d);
      };
      keep();
      // Pages are laid out again on the next frame: check once more after it.
      requestAnimationFrame(() => requestAnimationFrame(keep));
    }
  }

  // Scroll the note's box by d px; a short note gets room at the end first
  // (taken away when editing stops), so the words can stay where they were.
  function scrollKeep(node, d) {
    let sc = scrollBox(node);
    if (d > 0) {
      const left = sc.scrollHeight - sc.clientHeight - sc.scrollTop;
      if (left < d) {
        let room = el.querySelector('.edit-room');
        if (!room) { room = document.createElement('div'); room.className = 'edit-room'; room.setAttribute('aria-hidden', 'true'); el.appendChild(room); }
        room.style.height = `${(parseFloat(room.style.height) || 0) + Math.ceil(d - left) + 1}px`;
        sc = scrollBox(node); // the room may make the note's own box the one that scrolls
        // A note shorter than the screen first fills the screen: add a screenful.
        if (sc.scrollHeight - sc.clientHeight - sc.scrollTop < d) {
          room.style.height = `${parseFloat(room.style.height) + sc.clientHeight}px`;
          sc = scrollBox(node);
        }
      }
    }
    if (sc === document.scrollingElement) window.scrollBy(0, d); else sc.scrollTop += d;
  }

  // The scrolling box the note sits in (the page, or a notebook's pane).
  function scrollBox(node) {
    for (let p = node?.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 4) return p;
    }
    return document.scrollingElement;
  }

  async function stopEditing() {
    await flush(true);
    if (id === 'new') { ctx.back(); return; }
    editing = false;
    document.body.classList.remove('editing');
    el.querySelector('.edit-room')?.remove();
    editor?.setEditable(false);
    $('#n-edit', el).textContent = 'Edit';
    $('#n-edit', el).classList.remove('btn-primary');
    drawHead();
    drawFigures();
    drawExtra();
    drawDetails();
    drawConnections();
    drawOutline();
    ctx.runOcr();
  }

  function markDirty() {
    dirty = true;
    setSave('Saving…');
    saveSoon();
    outlineSoon();
  }
  const saveSoon = debounce(() => persist(), 700);

  async function flush(force = false) {
    saveSoon.cancel();
    if (dirty || force) await persist(force);
  }

  // A new, empty note offers templates under the text (meeting, lecture...):
  // one tap fills in the headings and, if it has none yet, the title.
  function drawTemplates() {
    const box = $('#n-tpl', el);
    if (!box) return;
    const n = note();
    const empty = editor && editing && !compact && n && !n.daily && !editor.getText().trim() && editor.state.doc.childCount <= 1 && !n.files.length;
    if (!empty) { box.hidden = true; box.innerHTML = ''; return; }
    if (!box.hidden && box.innerHTML) return;
    import('../templates.js').then(({ TEMPLATES, fromTemplate }) => {
      if (!editor || editor.getText().trim()) return;
      box.innerHTML = `${html`<span class="tpl-hint">Start from a template</span>${TEMPLATES.map((t) => html`<button type="button" class="chip sm" data-tpl="${t.id}">${t.name}</button>`)}`}`;
      box.hidden = false;
      box.querySelectorAll('[data-tpl]').forEach((b) => {
        b.onclick = () => {
          const t = fromTemplate(b.dataset.tpl);
          if (!t || !editor) return;
          const ti = $('#n-title', el);
          if (ti && !ti.value.trim() && t.title) { ti.value = t.title; ti.dispatchEvent(new Event('input')); }
          editor.commands.setContent(t.doc, true);
          // Cursor in the first empty line, under the first heading.
          let at = null;
          editor.state.doc.descendants((nd, pos) => { if (at == null && nd.type.name === 'paragraph' && !nd.content.size) at = pos + 1; return at == null; });
          editor.commands.focus(at ?? 'end');
          drawTemplates();
        };
      });
    });
  }

  async function persist() {
    const n = note();
    if (!n || !editor || !rich) return;
    dirty = false;
    const doc = editor.getJSON();
    const body = rich.markdownOf(doc);
    const titleEl = $('#n-title', el);
    const title = titleEl ? titleEl.value.replace(/\s+/g, ' ').trim() : n.title;
    const next = { ...n, doc, body, title, titleAuto: !title };
    if (id === 'new') {
      draft = next;
      if (!title && !docPlainText(doc).trim() && !next.files.length) { setSave(''); return; }
      try {
        const saved = await V.saveNote(next);
        guard.mark(saved, doc);
        id = saved.id;
        draft = null;
        ctx.navigate(`#/note/${saved.id}`, { replace: true, silent: true });
        setSave('Saved');
      } catch (e) { saveFailed(e); }
      return;
    }
    const cur = state.notes.get(id);
    if (!cur) return;
    // The note changed elsewhere (another device's sync) since the editor last
    // matched it. Nothing new typed here: show that version. Typed here: keep
    // these words, and the other version as a conflict copy in the inbox.
    if (guard.theirs(cur)) {
      if (!guard.mine(doc)) {
        bringIn(cur);
        // A new title typed here still counts.
        if (title !== cur.title && document.activeElement === $('#n-title', el)) {
          try { guard.mark(await V.saveNote({ ...cur, title, titleAuto: !title }), editor.getJSON()); } catch (e) { saveFailed(e); }
        }
        return;
      }
      guard.mark(cur, doc); // at once, so a second save meanwhile doesn't make another copy
      try {
        await V.saveConflictCopy(cur);
        toast('This note was also changed on another device. That version is in your inbox as a conflict copy.');
      } catch (e) { saveFailed(e); return; }
    }
    if (cur.body === body && cur.title === title && JSON.stringify(cur.doc) === JSON.stringify(doc)) { guard.mark(cur, doc); setSave('Saved'); return; }
    try {
      const saved = await V.saveNote({ ...cur, doc, body, title, titleAuto: !title });
      guard.mark(saved, doc);
      setSave('Saved');
    } catch (e) { saveFailed(e); }
  }

  // Show the stored version of the note in the editor (it changed elsewhere and
  // nothing new was typed here).
  function bringIn(n) {
    if (!editor || !rich) return;
    showDoc(editor, rich.noteDoc(n));
    guard.mark(n, editor.getJSON());
    const t = $('#n-title', el);
    if (t && document.activeElement !== t && !n.titleAuto && t.value !== n.title) t.value = n.title;
  }

  // A save that failed: a short word at the top, the reason in a message
  // (a full device says so). The next change tries again.
  function saveFailed(e) {
    setSave('Not saved');
    toast(plainError(e, 'Couldn’t save this note. Your next change tries again.'));
  }
  function setSave(t) {
    saveState = t;
    const s = $('#n-save', el);
    if (s) s.textContent = t;
  }

  // ---------- Actions ----------
  async function linkTo() {
    const n = note();
    if (id === 'new') { await persist(true); if (id === 'new') { toast('Write something first'); return; } }
    const other = await notePicker({ exclude: [n.id, ...n.links] });
    if (other) { await V.linkNotes(id, other); toast('Linked'); }
  }

  async function seal(sealed) {
    const s = V.sealedState();
    if (s === 'none') {
      const go = await confirmSheet({ title: 'Set up sealed notes first', body: 'Sealed notes use a second passphrase and are never shared with Claude. You can set this up in Settings.', confirm: 'Open Settings' });
      if (go) ctx.navigate('#/settings');
      return false;
    }
    if (s === 'locked') {
      const ok = await passphraseSheet({ title: 'Unlock sealed notes', confirmLabel: 'Unlock', check: (p) => V.unlockSealed(p) });
      if (!ok) return false;
    }
    if (id === 'new') { draft = { ...draft, sealed }; return true; }
    try {
      await V.setSealed(id, sealed);
      toast(sealed ? 'Sealed' : 'Unsealed');
      return true;
    } catch (e) { toast(plainError(e)); return false; }
  }

  async function moveToNotebook() {
    const n = note();
    const dest = await notebookPicker({ title: 'Move to a notebook' });
    if (!dest) return;
    const nb = state.notebooks.get(dest.notebook);
    const why = V.moveBlocked(n, dest.notebook);
    if (why) { toast(why); return; }
    await patch({ notebook: dest.notebook, section: dest.section, region: nb?.region || null, inbox: false, suggestedRegion: null, parent: null }, { force: true });
    toast(`Moved to ${nb?.title}`);
    drawHead();
  }

  async function more() {
    const n = note();
    if (!n) return;
    await flush();
    const items = [
      { value: 'edit', label: editing ? 'Done editing' : 'Edit' },
      { value: 'link', label: 'Link to another note' },
      { value: 'sub', label: 'Add a sub-note' },
      { value: 'notebook', label: n.notebook ? 'Move to another notebook' : 'Move into a notebook' },
      ...(canPage() ? [{ value: 'pages', label: 'Pages and layout' }] : []),
      { value: 'highlights', label: 'Highlights in this note' },
      { value: 'history', label: 'Version history' },
      { value: 'md', label: 'Export as Markdown' },
      { value: 'print', label: 'Print or save as PDF' },
      { value: n.sealed ? 'unseal' : 'seal', label: n.sealed ? 'Unseal' : 'Seal this note' },
    ];
    if (!n.inbox && !n.notebook) items.push({ value: 'inbox', label: 'Move back to inbox' });
    if (n.notebook) items.push({ value: 'out', label: 'Take out of the notebook' });
    if (id !== 'new') items.push({ value: 'delete', label: 'Delete note', danger: true });
    const act = await menuSheet(displayTitle(n), items);
    if (act === 'edit') (editing ? stopEditing() : startEditing());
    if (act === 'link') linkTo();
    if (act === 'sub') { await persist(true); if (id !== 'new') ctx.navigate(`#/note/new?parent=${id}`); }
    if (act === 'notebook') moveToNotebook();
    if (act === 'pages') pagesPanel(null);
    if (act === 'highlights') { await persist(true); ctx.navigate(`#/highlights?note=${id}`); }
    if (act === 'history') { const { openHistory } = await import('./history.js'); openHistory(state.notes.get(id) || n, ctx); }
    if (act === 'md') {
      const { noteToMarkdown, safeName } = await import('../export.js');
      downloadText(`${safeName(displayTitle(n))}.md`, noteToMarkdown(state.notes.get(id) || n));
    }
    if (act === 'print') { if (editing) await stopEditing(); setTimeout(() => window.print(), 100); }
    if (act === 'seal') seal(true);
    if (act === 'unseal') seal(false);
    if (act === 'inbox') await V.saveNote({ ...n, inbox: true, region: null, suggestedRegion: n.region });
    if (act === 'out') await V.saveNote({ ...n, notebook: null, section: null, parent: null, inbox: !n.region });
    if (act === 'delete') {
      const kids = subNotes(n).length;
      const ok = await confirmSheet({ title: 'Delete this note?', body: `It goes to Recently deleted for 30 days, on all your devices, so you can put it back.${kids ? ` Its ${kids} sub-note${kids === 1 ? '' : 's'} will move up a level.` : ''}`, confirm: 'Delete', danger: true });
      if (ok) {
        destroyEditor();
        await V.binNote(n.id);
        toast('Moved to Recently deleted');
        ctx.navigate(compact ? '#/map' : n.notebook ? `#/notebook/${n.notebook}` : '#/notes', { replace: true });
      }
    }
  }

  start();

  return {
    update(p) {
      if (p.id === id) return;
      flush();
      savePlace();
      id = p.id;
      params = p;
      editing = false;
      draft = null;
      start();
    },
    onEvent(evt) {
      if (id === 'new') return;
      if (evt.type === 'delete' && evt.id === id) { drawShell(); return; }
      if (['note', 'delete', 'remote', 'sealed', 'config', 'ocr', 'notebook'].includes(evt.type)) {
        if (evt.type === 'ocr' && evt.id && evt.id !== id) return;
        const n = state.notes.get(id);
        if (!n) { drawShell(); return; }
        // The note changed elsewhere (another device, or another screen here):
        // show it now unless there are words typed here that aren't saved yet
        // (then the next save keeps both, see persist).
        if (editor && rich && guard.theirs(n) && !dirty && !guard.mine(editor.getJSON())) bringIn(n);
        if (!editing) { drawHead(); drawFigures(); drawExtra(); } else if (evt.type === 'ocr') drawFigures();
        if (recSig(note()) !== shownSig) drawRecordings();
        drawProps();
        drawConnections();
        applyPageMode();
        if (evt.type === 'config' || evt.type === 'remote') { const h = $('#n-rich', el); if (h) applyTextDefaults(textFor(n, state.config), h); }
      }
    },
    destroy() {
      savePlace();
      clearTimeout(placeTimer);
      settleTimers.forEach(clearTimeout);
      window.removeEventListener('resize', onWinResize);
      USER_EVS.forEach((t) => window.removeEventListener(t, onUser, { capture: true }));
      document.removeEventListener('scroll', onAnyScroll, { capture: true });
      document.removeEventListener('visibilitychange', onHide);
      document.removeEventListener('paste', onPaste, true);
      flush();
      destroyEditor();
      if (!compact) leaveNote();
    },
  };
}
