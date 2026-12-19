// Typed notes: a rich text editor (Tiptap) with headings, bullets, checklists,
// tables, callouts with labels, post-its, stickers, due dates, [[links]] and
// page breaks.

import {
  Editor, Node, Extension, InputRule, mergeAttributes, wrappingInputRule, nodeInputRule, generateJSON,
  StarterKit, TaskList, TaskItem, Table, TableRow, TableCell, TableHeader,
  TextStyle, Color, FontFamily, FontSize, Highlight, TextAlign, Placeholder,
  Plugin, PluginKey, Decoration, DecorationSet, TextSelection,
} from '../../vendor/editor.bundle.js';
import { mdToHtml } from '../markdown.js';
import { state } from '../vault.js';
import * as V from '../vault.js';
import { labelMap, titleIndex, LABEL_COLORS } from '../model.js';
import { docToMarkdown, findDue } from '../doc.js';
import { stickerDef, stickerSVG, labelDef, postitColor } from '../stickers.js';
import { esc, toast } from '../util.js';
import { tooltips } from '../ui.js';
import { darkInk, darkHighlight } from '../theme.js';
import { FONTS, fontCss } from '../fonts.js';
import { compressImage } from '../images.js';
import { imagesIn } from '../clipimages.js';
import { icons } from '../icons.js';
import { isFormula, evalGrid, sameRow, colLetter, parseNum, ERRORS, swapRowRefs } from '../tablecalc.js';

// The fonts live in fonts.js; re-exported for the toolbar and note screen.
export { FONTS, fontCss };

// Text colours: ten hues, each in three strengths, like the named colours in
// Notion and the shade grid in Google Docs. Tuned to read well on white; in
// dark mode each is shown brightened (see darkInk).
export const HUES = ['Grey', 'Brown', 'Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink'];
export const TEXT_PALETTE = [
  { name: 'Bright', colors: ['#8A8F98', '#B5835A', '#E03E3E', '#F2711C', '#D9A20B', '#2DA44E', '#0FA3A3', '#2F80ED', '#9B51E0', '#E0559C'] },
  { name: 'Classic', colors: ['#6B7280', '#976D57', '#C4554D', '#CC782F', '#B8862B', '#548164', '#2E8A86', '#487CA5', '#8A67AB', '#B35488'] },
  { name: 'Deep', colors: ['#3F4650', '#6B4A3A', '#9B2C2C', '#A0521C', '#8C6A1E', '#2F6B4F', '#1F6467', '#2B5684', '#5E3F8A', '#8A2F64'] },
];
// Highlights: soft pastels (like a light wash) and brighter marker colours.
export const HL_PALETTE = [
  { name: 'Soft', colors: ['#E9E9E7', '#EEE0DA', '#FFD6D6', '#FFE0C2', '#FFF1B8', '#D7F2E1', '#CFF0EE', '#CFE0F5', '#E6DDF7', '#F5D6EC'] },
  { name: 'Marker', colors: ['#D5D8DC', '#E3C9B4', '#FFADAD', '#FFC98B', '#FFF475', '#B9F6A9', '#A6F0E8', '#A8D8FF', '#D9C2FF', '#FFB3DE'] },
];
export const TEXT_COLORS = TEXT_PALETTE.flatMap((r) => r.colors);
export const HIGHLIGHTS = HL_PALETTE.flatMap((r) => r.colors);
export const colourName = (c) => {
  const C = String(c || '').toUpperCase();
  for (const [rows, kind] of [[TEXT_PALETTE, ''], [HL_PALETTE, ' highlight']]) {
    for (const r of rows) { const i = r.colors.indexOf(C); if (i >= 0) return `${HUES[i]}, ${r.name.toLowerCase()}${kind}`; }
  }
  return C;
};

// Text colour and highlight carry their dark-mode versions with them, so the
// app can show them readable on a dark background (CSS picks them up).
const ToneColor = Color.extend({
  addGlobalAttributes() {
    return [{
      types: this.options.types,
      attributes: {
        color: {
          default: null,
          parseHTML: (el) => el.style.color?.replace(/['"]+/g, '') || null,
          renderHTML: (a) => (a.color ? { style: `color: ${a.color}; --tcd: ${darkInk(a.color)}` } : {}),
        },
      },
    }];
  },
});
const ToneHighlight = Highlight.extend({
  addAttributes() {
    return {
      color: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-color') || el.style.backgroundColor,
        renderHTML: (a) => (a.color ? { 'data-color': a.color, style: `background-color: ${a.color}; color: inherit; --hld: ${darkHighlight(a.color)}` } : {}),
      },
    };
  },
});

const newTid = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const fmtDue = (iso) => {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
};

// ---- Custom nodes --------------------------------------------------------------

const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return { label: { default: 'important', parseHTML: (el) => el.getAttribute('data-callout') || 'important', renderHTML: (a) => ({ 'data-callout': a.label }) } };
  },
  parseHTML() { return [{ tag: 'div[data-callout]' }]; },
  renderHTML({ HTMLAttributes }) { return ['div', mergeAttributes(HTMLAttributes, { class: 'callout' }), 0]; },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement('div');
      dom.className = 'callout';
      const head = document.createElement('button');
      head.type = 'button';
      head.className = 'callout-label';
      head.contentEditable = 'false';
      const content = document.createElement('div');
      content.className = 'callout-body';
      dom.append(head, content);
      const paint = (n) => {
        const l = labelMap(state.config).get(n.attrs.label) || { name: n.attrs.label, color: '#6B7A85' };
        head.innerHTML = `<span class="tagdot" style="background:${esc(l.color)}"></span>${esc(l.name)}`;
        dom.style.setProperty('--callout', l.color);
        head.setAttribute('aria-label', `Callout label: ${l.name}. Change label`);
      };
      paint(node);
      head.addEventListener('click', (e) => {
        e.preventDefault();
        if (!editor.isEditable) return;
        editor.storage.callout.pick?.((label) => {
          if (!label) return;
          const pos = getPos();
          editor.chain().command(({ tr }) => { tr.setNodeMarkup(pos, undefined, { ...node.attrs, label }); return true; }).run();
        });
      });
      return {
        dom,
        contentDOM: content,
        update(n) { if (n.type.name !== 'callout') return false; node = n; paint(n); return true; },
        ignoreMutation: (m) => !content.contains(m.target),
      };
    };
  },
  addStorage() { return { pick: null }; },
  addInputRules() {
    return [wrappingInputRule({ find: /^!\s$/, type: this.type, getAttributes: { label: 'important' } })];
  },
  addCommands() {
    return {
      setCallout: (attrs) => ({ commands }) => commands.wrapIn(this.name, attrs),
      toggleCallout: (attrs) => ({ commands, editor }) => (editor.isActive('callout') ? commands.lift(this.name) : commands.wrapIn(this.name, attrs)),
    };
  },
});

const PostIt = Node.create({
  name: 'postit',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return { color: { default: 'yellow', parseHTML: (el) => el.getAttribute('data-postit') || 'yellow', renderHTML: (a) => ({ 'data-postit': a.color }) } };
  },
  parseHTML() { return [{ tag: 'div[data-postit]' }]; },
  renderHTML({ HTMLAttributes }) { return ['div', mergeAttributes(HTMLAttributes, { class: 'postit-block' }), 0]; },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div');
      dom.className = 'postit-block';
      const paint = (n) => { const c = postitColor(n.attrs.color); dom.style.setProperty('--pi', c.bg); dom.style.setProperty('--pf', c.fold); };
      paint(node);
      return { dom, contentDOM: dom, update(n) { if (n.type.name !== 'postit') return false; paint(n); return true; } };
    };
  },
  addCommands() {
    return { togglePostIt: (attrs) => ({ commands, editor }) => (editor.isActive('postit') ? commands.lift(this.name) : commands.wrapIn(this.name, attrs)) };
  },
});

const LabelChip = Node.create({
  name: 'labelChip',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return { label: { default: 'important', parseHTML: (el) => el.getAttribute('data-label'), renderHTML: (a) => ({ 'data-label': a.label }) } };
  },
  parseHTML() { return [{ tag: 'span[data-label]' }]; },
  renderHTML({ HTMLAttributes }) { return ['span', mergeAttributes(HTMLAttributes, { class: 'label-chip' })]; },
  renderText({ node }) { return labelMap(state.config).get(node.attrs.label)?.name || node.attrs.label; },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('span');
      dom.className = 'label-chip';
      dom.contentEditable = 'false';
      const paint = (n) => {
        const l = labelMap(state.config).get(n.attrs.label) || { name: n.attrs.label, color: '#6B7A85' };
        const d = labelDef(l);
        dom.innerHTML = stickerSVG(d, { w: Math.round(d.w * 0.56), h: Math.round(d.h * 0.56) });
        dom.setAttribute('role', 'img');
        dom.setAttribute('aria-label', `Label: ${l.name}`);
        dom.dataset.label = n.attrs.label;
      };
      paint(node);
      // Redrawn once the label font has loaded, so every chip matches (stickers.js).
      let cur = node;
      const again = () => paint(cur);
      window.addEventListener('sb-labelfont', again);
      return {
        dom,
        update(n) { if (n.type.name !== 'labelChip') return false; cur = n; paint(n); return true; },
        destroy() { window.removeEventListener('sb-labelfont', again); },
      };
    };
  },
});

// "#word" in typed text: the label with that name (hyphens and underscores
// count as spaces, any case), made on the spot if there isn't one yet, in a
// colour no other label uses. Returns its id.
const nameKey = (s) => String(s || '').toLowerCase().replace(/[-_\s]+/g, ' ').trim();
export function findLabel(name) {
  const k = nameKey(name);
  return (state.config?.labels || []).find((l) => nameKey(l.name) === k || l.id === k.replace(/ /g, '-')) || null;
}
export function labelForName(raw) {
  const have = findLabel(raw);
  if (have) return have.id;
  const labels = state.config?.labels || [];
  const name = String(raw).replace(/[-_]+/g, ' ').trim();
  let id = nameKey(name).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'label';
  while (labels.some((l) => l.id === id)) id += '-2';
  const used = new Set(labels.map((l) => l.color));
  const color = LABEL_COLORS.find((c) => !used.has(c)) || LABEL_COLORS[labels.length % LABEL_COLORS.length];
  // saveConfig sets the new list at once (before it writes), so the chip
  // below finds its name straight away.
  V.saveConfig({ labels: [...labels, { id, name, color }] }).catch(() => {});
  made.add(id);
  return id;
}
// A label made from "#word" that nothing uses a few seconds later (Backspace
// put the words back) is taken away again, so the list doesn't fill up.
const made = new Set();
function dropIfUnused(id, editor) {
  if (!made.has(id)) return;
  const uses = (doc) => JSON.stringify(doc || '').includes(`"label":"${id}"`);
  if (editor && !editor.isDestroyed && uses(editor.getJSON())) { made.delete(id); return; }
  for (const n of state.notes.values()) {
    if (uses(n.doc) || (n.labels || []).some((x) => x.l === id)) { made.delete(id); return; }
  }
  made.delete(id);
  V.saveConfig({ labels: (state.config.labels || []).filter((l) => l.id !== id) }).catch(() => {});
}

// Typing "#investing" then a space or punctuation turns it into the label
// "investing" (Backspace straight after puts the words back).
const HashLabels = Extension.create({
  name: 'hashLabels',
  addInputRules() {
    const ext = this;
    return [new InputRule({
      find: /(?:^|[\s(])#(\p{L}[\p{L}\p{N}_-]{1,30})([\s.,;:!?)])$/u,
      handler: ({ state: st, range, match }) => {
        const type = st.schema.nodes.labelChip;
        if (!type || !ext.editor.isEditable) return null;
        const from = range.to - match[1].length - 1;
        if (from < range.from) return null;
        const id = labelForName(match[1]);
        if (made.has(id)) setTimeout(() => dropIfUnused(id, ext.editor), 4000);
        const { tr } = st;
        tr.replaceWith(from, range.to, type.create({ label: id }));
        tr.insertText(match[2], from + 1);
        tr.setSelection(TextSelection.create(tr.doc, from + 1 + match[2].length));
        return undefined;
      },
    })];
  },
});

const Sticker = Node.create({
  name: 'sticker',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return {
      pack: { default: 'marks', parseHTML: (el) => el.getAttribute('data-pack'), renderHTML: (a) => ({ 'data-pack': a.pack }) },
      key: { default: 'star', parseHTML: (el) => el.getAttribute('data-key'), renderHTML: (a) => ({ 'data-key': a.key }) },
    };
  },
  parseHTML() { return [{ tag: 'span[data-pack]' }]; },
  renderHTML({ HTMLAttributes }) { return ['span', mergeAttributes(HTMLAttributes, { class: 'sticker-inline' })]; },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('span');
      dom.className = 'sticker-inline';
      dom.contentEditable = 'false';
      const def = stickerDef(node.attrs.pack, node.attrs.key);
      if (def) {
        const s = 30 / Math.max(def.w, def.h);
        dom.innerHTML = stickerSVG(def, { w: Math.round(def.w * s * 1.2), h: Math.round(def.h * s * 1.2) });
        dom.setAttribute('role', 'img');
        dom.setAttribute('aria-label', def.name || 'Sticker');
      }
      return { dom };
    };
  },
});

const DueDate = Node.create({
  name: 'dueDate',
  group: 'inline',
  inline: true,
  atom: true,
  addAttributes() {
    return { date: { default: null, parseHTML: (el) => el.getAttribute('data-due'), renderHTML: (a) => ({ 'data-due': a.date }) } };
  },
  parseHTML() { return [{ tag: 'span[data-due]' }]; },
  renderHTML({ HTMLAttributes }) { return ['span', mergeAttributes(HTMLAttributes, { class: 'due-chip' })]; },
  renderText({ node }) { return node.attrs.date ? ` 📅 ${node.attrs.date}` : ''; },
  addStorage() { return { pick: null }; },
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement('button');
      dom.type = 'button';
      dom.className = 'due-chip';
      dom.contentEditable = 'false';
      const paint = (n) => {
        const late = n.attrs.date && n.attrs.date < new Date().toISOString().slice(0, 10);
        dom.classList.toggle('late', !!late);
        dom.textContent = `📅 ${fmtDue(n.attrs.date)}`;
        dom.setAttribute('aria-label', `Due ${fmtDue(n.attrs.date)}. Change date`);
      };
      paint(node);
      dom.addEventListener('click', (e) => {
        e.preventDefault();
        editor.storage.dueDate.pick?.(node.attrs.date, (date) => {
          const pos = getPos();
          if (date === null) editor.chain().command(({ tr }) => { tr.delete(pos, pos + 1); return true; }).run();
          else if (date) editor.chain().command(({ tr }) => { tr.setNodeMarkup(pos, undefined, { date }); return true; }).run();
        });
      });
      return { dom, update(n) { if (n.type.name !== 'dueDate') return false; node = n; paint(n); return true; } };
    };
  },
});

const ImageFile = Node.create({
  name: 'imageFile',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      fileId: { default: null, parseHTML: (el) => el.getAttribute('data-file'), renderHTML: (a) => ({ 'data-file': a.fileId }) },
      w: { default: null }, h: { default: null },
    };
  },
  parseHTML() { return [{ tag: 'figure[data-file]' }]; },
  renderHTML({ HTMLAttributes }) { return ['figure', mergeAttributes(HTMLAttributes, { class: 'rich-image' })]; },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('figure');
      dom.className = 'rich-image';
      const img = document.createElement('img');
      img.alt = '';
      if (node.attrs.w && node.attrs.h) img.style.aspectRatio = `${node.attrs.w} / ${node.attrs.h}`;
      dom.appendChild(img);
      V.fileURL(node.attrs.fileId).then((u) => { if (u) img.src = u; });
      return { dom };
    };
  },
});

// A page break: the next text starts on a new page (typed notes shown as
// pages, printing and PDF export). Word files bring these in too. While the
// note is one endless page it shows as a thin dashed line.
const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() { return [{ tag: 'div[data-page-break]' }]; },
  renderHTML() { return ['div', { 'data-page-break': '', class: 'page-break' }]; },
  addNodeView() {
    return () => {
      const dom = document.createElement('div');
      dom.className = 'page-break';
      dom.dataset.pageBreak = '';
      dom.contentEditable = 'false';
      dom.setAttribute('role', 'separator');
      dom.setAttribute('aria-label', 'Page break');
      dom.innerHTML = '<span>New page</span>';
      return { dom };
    };
  },
  addCommands() {
    return {
      // A new page at the cursor: before the block when the cursor is at its
      // start (that block moves to the new page), else after it, with an
      // empty line to write on.
      addPageBreak: () => ({ state, tr, dispatch }) => {
        const { $from } = state.selection;
        const type = state.schema.nodes.pageBreak;
        const para = state.schema.nodes.paragraph;
        if (!type) return false;
        if (!dispatch) return true;
        const top = $from.depth >= 1 ? $from.before(1) : state.doc.content.size;
        const block = $from.depth >= 1 ? $from.node(1) : null;
        const atStart = block && block.isTextblock && $from.parentOffset === 0 && $from.depth === 1;
        let at;
        if (atStart) {
          tr.insert(top, type.create());
          at = top + 2; // inside the block, now on the new page
        } else {
          const after = block ? $from.after(1) : state.doc.content.size;
          const next = tr.doc.resolve(after).nodeAfter;
          if (next && next.isTextblock && next.content.size === 0) {
            tr.insert(after, type.create());
            at = after + 2;
          } else {
            tr.insert(after, [type.create(), para.create()]);
            at = after + 2;
          }
        }
        tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(at, tr.doc.content.size))));
        tr.scrollIntoView();
        return true;
      },
    };
  },
});

// Task items carry a stable id (so the Tasks screen can tick them) and the
// time they were ticked.
const TaskItemX = TaskItem.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      tid: { default: null, parseHTML: (el) => el.getAttribute('data-tid'), renderHTML: (a) => (a.tid ? { 'data-tid': a.tid } : {}) },
      doneAt: { default: null, rendered: false },
      // 'no' once the owner has undone a due date read from the words.
      autoDue: { default: null, rendered: false },
    };
  },
}).configure({ nested: true, onReadOnlyChecked: () => true });

// Indent for ordinary lines and headings (lists have their own levels): each
// step moves the line 2 em to the right, up to 8 steps. Tab and Shift+Tab do
// the same outside lists and tables. Drawn on canvas by drawRichText too.
export const INDENT_MAX = 8;
const inList = (editor) => editor.isActive('listItem') || editor.isActive('taskItem');
const shiftIndent = (d) => ({ state: st, tr, dispatch }) => {
  const { from, to } = st.selection;
  let changed = false;
  st.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== 'paragraph' && node.type.name !== 'heading') return;
    const v = Math.max(0, Math.min(INDENT_MAX, (node.attrs.indent || 0) + d));
    if (v === (node.attrs.indent || 0)) return;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: v });
    changed = true;
  });
  if (changed && dispatch) dispatch(tr);
  return changed;
};
const Indent = Extension.create({
  name: 'indent',
  priority: 50,
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading'],
      attributes: {
        indent: {
          default: 0,
          parseHTML: (el) => Math.min(INDENT_MAX, Math.max(0, parseInt(el.getAttribute('data-indent') || '0', 10) || 0)),
          renderHTML: (a) => (a.indent ? { 'data-indent': a.indent, style: `margin-left: ${a.indent * 2}em` } : {}),
        },
      },
    }];
  },
  addCommands() {
    return { indentMore: () => shiftIndent(1), indentLess: () => shiftIndent(-1) };
  },
  addKeyboardShortcuts() {
    const ok = () => !inList(this.editor) && !this.editor.isActive('table');
    return {
      Tab: () => ok() && this.editor.commands.indentMore(),
      'Shift-Tab': () => ok() && this.editor.commands.indentLess(),
    };
  },
});

// Indent more or less: list items move a level; other lines move right or left.
export function indent(editor, d) {
  const ch = () => editor.chain().focus();
  if (inList(editor)) {
    if (d > 0) { if (!ch().sinkListItem('listItem').run()) ch().sinkListItem('taskItem').run(); } else if (!ch().liftListItem('listItem').run()) ch().liftListItem('taskItem').run();
    return;
  }
  if (d > 0) ch().indentMore().run(); else ch().indentLess().run();
}

const TaskIds = Extension.create({
  name: 'taskIds',
  addProseMirrorPlugins() {
    return [new Plugin({
      key: new PluginKey('taskIds'),
      appendTransaction(trs, oldState, newState) {
        if (!trs.some((t) => t.docChanged)) return null;
        let tr = null;
        const seen = new Set();
        newState.doc.descendants((node, pos) => {
          if (node.type.name !== 'taskItem') return true;
          let { tid, checked, doneAt } = node.attrs;
          let change = false;
          if (!tid || seen.has(tid)) { tid = newTid(); change = true; }
          seen.add(tid);
          if (checked && !doneAt) { doneAt = Date.now(); change = true; }
          if (!checked && doneAt) { doneAt = null; change = true; }
          if (change) { tr = tr || newState.tr; tr.setNodeMarkup(pos, undefined, { ...node.attrs, tid, doneAt }); }
          return true;
        });
        return tr;
      },
    })];
  },
});

// A checklist item whose words give a date ("tomorrow", "by Friday", "20 Dec")
// gets that due date when the cursor leaves it, with Undo in the message.
// Only words typed just now count, an item that already has a date is left
// alone, and after Undo that item never gets one by itself again.
const AutoDue = Extension.create({
  name: 'autoDue',
  addProseMirrorPlugins() {
    let cur = null;
    const itemAt = (st) => {
      const $f = st.selection.$from;
      for (let d = $f.depth; d > 0; d--) if ($f.node(d).type.name === 'taskItem') return $f.node(d);
      return null;
    };
    const find = (doc, tid) => {
      let hit = null;
      doc.descendants((n, pos) => {
        if (hit) return false;
        if (n.type.name === 'taskItem' && n.attrs.tid === tid) { hit = { n, pos }; return false; }
        return true;
      });
      return hit;
    };
    const firstText = (item) => (item?.firstChild?.type.name === 'paragraph' ? item.firstChild.textContent : '');
    const hasDue = (item) => { let y = false; item.firstChild?.descendants((c) => { if (c.type.name === 'dueDate') y = true; }); return y; };
    const undo = (view, tid) => {
      const hit = find(view.state.doc, tid);
      if (!hit) return;
      const tr = view.state.tr;
      const dues = [];
      hit.n.firstChild?.descendants((c, p) => { if (c.type.name === 'dueDate') dues.push(hit.pos + 2 + p); });
      for (const p of dues.reverse()) tr.delete(p, p + 1);
      tr.setNodeMarkup(hit.pos, undefined, { ...hit.n.attrs, autoDue: 'no' });
      view.dispatch(tr);
      view.focus(); // back to where you were typing
    };
    const check = (view, was) => {
      if (!view.editable || !was?.tid) return;
      const hit = find(view.state.doc, was.tid);
      if (!hit || hit.n.attrs.autoDue === 'no' || hasDue(hit.n) || !hit.n.firstChild) return;
      const text = firstText(hit.n);
      if (text === was.text) return;
      const d = findDue(text);
      if (!d || (was.text && findDue(was.text)?.words === d.words)) return;
      const type = view.state.schema.nodes.dueDate;
      const end = hit.pos + 1 + hit.n.firstChild.nodeSize - 1;
      view.dispatch(view.state.tr.insert(end, type.create({ date: d.iso })));
      toast(`Due ${fmtDue(d.iso)}, from “${d.words}”`, { action: { label: 'Undo', run: () => undo(view, was.tid) } });
    };
    const leave = (view) => { const was = cur; cur = null; if (was) setTimeout(() => { try { if (!view.isDestroyed) check(view, was); } catch { /* editor closed */ } }, 0); };
    return [new Plugin({
      key: new PluginKey('autoDue'),
      view: () => ({
        update(view) {
          if (!view.hasFocus()) return;
          const it = itemAt(view.state);
          const tid = it?.attrs.tid || null;
          if (cur && cur.tid !== tid) leave(view);
          if (tid && (!cur || cur.tid !== tid)) cur = { tid, text: firstText(it) };
        },
      }),
      props: { handleDOMEvents: { blur(view) { leave(view); return false; } } },
    })];
  },
});

const ShadedCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      background: { default: null, parseHTML: (el) => el.getAttribute('data-bg'), renderHTML: (a) => (a.background ? { 'data-bg': a.background, style: `background-color:${a.background}` } : {}) },
      // How a sum's answer shows ("Show as": tablecalc.readFmt). Older app versions drop it.
      fmt: { default: null, parseHTML: (el) => el.getAttribute('data-fmt'), renderHTML: (a) => (a.fmt ? { 'data-fmt': a.fmt } : {}) },
    };
  },
});
const ShadedHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      background: { default: null, parseHTML: (el) => el.getAttribute('data-bg'), renderHTML: (a) => (a.background ? { 'data-bg': a.background, style: `background-color:${a.background}` } : {}) },
      // How a sum's answer shows ("Show as": tablecalc.readFmt). Older app versions drop it.
      fmt: { default: null, parseHTML: (el) => el.getAttribute('data-fmt'), renderHTML: (a) => (a.fmt ? { 'data-fmt': a.fmt } : {}) },
    };
  },
});

// [[Note title]] links: styled in place, and followed when tapped while reading.
const WIKI = /\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/g;
const WikiLinks = Extension.create({
  name: 'wikiLinks',
  addStorage() { return { open: null }; },
  addProseMirrorPlugins() {
    const ext = this;
    return [new Plugin({
      key: new PluginKey('wikiLinks'),
      state: {
        init: (_, { doc }) => wikiDecos(doc),
        apply: (tr, old) => (tr.docChanged ? wikiDecos(tr.doc) : old),
      },
      props: {
        decorations(st) { return this.getState(st); },
        handleClick(view, pos, event) {
          const el = event.target.closest?.('[data-wl]');
          if (!el) return false;
          if (view.editable && !(event.metaKey || event.ctrlKey)) return false;
          ext.storage.open?.(el.dataset.wl);
          return true;
        },
      },
    })];
  },
});
function wikiDecos(doc) {
  const idx = titleIndex([...state.notes.values()]);
  const decos = [];
  doc.descendants((node, pos) => {
    if (!node.isText) return true;
    WIKI.lastIndex = 0;
    let m;
    while ((m = WIKI.exec(node.text))) {
      const title = m[1].trim();
      const hit = idx.get(title.toLowerCase());
      const start = pos + m.index;
      const end = start + m[0].length;
      decos.push(Decoration.inline(start, end, { class: hit ? 'wikilink' : 'wikilink missing', 'data-wl': title }));
      // The brackets (and "Title|" before a label) hide while reading.
      decos.push(Decoration.inline(start, start + 2 + (m[2] ? m[1].length + 1 : 0), { class: 'wl-br' }));
      decos.push(Decoration.inline(end - 2, end, { class: 'wl-br' }));
    }
    return true;
  });
  return DecorationSet.create(doc, decos);
}

// "/" menu and "[[" autocomplete. The host renders the list; this plugin tracks
// what's been typed and hands over keys while the list is open.
export const suggestKey = new PluginKey('suggest');
const Suggest = Extension.create({
  name: 'suggest',
  addStorage() { return { onChange: null, onKey: null }; },
  addProseMirrorPlugins() {
    const ext = this;
    return [new Plugin({
      key: suggestKey,
      view: () => ({
        update(view) {
          const { selection } = view.state;
          let found = null;
          if (selection.empty && view.editable) {
            const $f = selection.$from;
            const before = $f.parent.textBetween(0, $f.parentOffset, null, '￼');
            let m = before.match(/(?:^|\s)\/([\w ]{0,24})$/);
            if (m && !/\s{2}/.test(m[1])) found = { kind: 'slash', query: m[1], from: selection.from - m[1].length - 1, to: selection.from };
            m = before.match(/\[\[([^\]\n]{0,40})$/);
            if (m) found = { kind: 'wiki', query: m[1], from: selection.from - m[1].length - 2, to: selection.from };
          }
          ext.storage.onChange?.(found, view);
        },
        destroy() { ext.storage.onChange?.(null); },
      }),
      props: {
        handleKeyDown(view, event) {
          return ext.storage.onKey?.(event) || false;
        },
      },
    })];
  },
});

// ---- Tables: sums, and a bar to add rows and columns -----------------------------

// A cell that starts with "=" shows what it works out (tablecalc.js); the sum
// itself shows while the cursor is in that cell. While the cursor is in a
// table, its columns show their letters and a bar under it adds a row or a
// column, puts a sum in a column ("Work it out") or opens the table menu.
// A sum like =A-B typed in a cell is copied to the empty cells below it, and
// a new row gets the sums of the row above.
const CELL = new Set(['tableCell', 'tableHeader']);
export function tableGrid(table) {
  const grid = [];
  const cells = [];
  const fmts = [];
  table.forEach((row, rOff) => {
    const line = [];
    const cl = [];
    const fl = [];
    row.forEach((cell, cOff) => {
      cl[line.length] = { node: cell, off: 2 + rOff + cOff };
      fl[line.length] = cell.attrs.fmt || '';
      line.push(cell.textContent);
      for (let k = 1; k < (cell.attrs.colspan || 1); k++) line.push('');
    });
    grid.push(line);
    cells.push(cl);
    fmts.push(fl);
  });
  const header = table.firstChild?.firstChild?.type.name === 'tableHeader';
  return { grid, cells, fmts, header, body: header ? 1 : 0 };
}
// A last row of totals (sums, none of them row by row) stays last.
const totalRow = (line) => !!line && line.some(isFormula) && !line.some((t) => isFormula(t) && sameRow(t));
// Columns with numbers in them (`sums` too: columns of sums count).
const numericCols = (g, sums = false) => {
  const out = [];
  const w = Math.max(0, ...g.grid.map((r) => r.length));
  for (let c = 0; c < w; c++) if (g.grid.slice(g.body).some((r) => (sums && isFormula(r[c])) || (!isFormula(r[c]) && parseNum(r[c])))) out.push(c);
  return out;
};

const calcCache = new WeakMap();
function tableCalcs(doc) {
  let out = calcCache.get(doc);
  if (out) return out;
  out = [];
  doc.descendants((node, pos) => {
    if (node.isTextblock) return false;
    if (node.type.name !== 'table') return true;
    const g = tableGrid(node);
    const any = g.grid.some((r) => r.some(isFormula));
    out.push({ pos, node, ...g, res: any ? evalGrid(g.grid, { body: g.body, fmts: g.fmts }) : null });
    return false;
  });
  calcCache.set(doc, out);
  return out;
}

function tableAt(st) {
  const $h = st.selection.$head;
  for (let d = $h.depth; d > 0; d--) {
    if ($h.node(d).type.name === 'table') {
      const pos = $h.before(d);
      const node = $h.node(d);
      const g = tableGrid(node);
      let row = -1;
      let col = -1;
      g.cells.forEach((line, r) => line.forEach((cl, c) => { const a = pos + cl.off; if (st.selection.head > a && st.selection.head < a + cl.node.nodeSize) { row = r; col = c; } }));
      return { pos, node, ...g, row, col };
    }
  }
  return null;
}
const cellText = (at) => at + 2; // inside the cell's first paragraph
const para = (schema, text) => schema.nodes.paragraph.create(null, text ? schema.text(text) : null);

function addRowEnd(editor) {
  let t = tableAt(editor.state);
  if (!t) return;
  const last = t.grid.length - 1;
  const r = totalRow(t.grid[last]) && last > t.body ? last - 1 : last;
  editor.chain().focus().setTextSelection(cellText(t.pos + t.cells[r][0].off)).addRowAfter().run();
  t = tableAt(editor.state);
  const cl = t?.cells[r + 1]?.[0];
  if (cl) editor.chain().focus().setTextSelection(cellText(t.pos + cl.off)).run();
}
function addColEnd(editor) {
  let t = tableAt(editor.state);
  if (!t) return;
  const top = t.cells[0];
  const c = top.length - 1;
  editor.chain().focus().setTextSelection(cellText(t.pos + top[c].off)).addColumnAfter().run();
  t = tableAt(editor.state);
  const cl = t?.cells[0]?.[c + 1];
  if (cl) editor.chain().focus().setTextSelection(cellText(t.pos + cl.off)).run();
}

async function workItOut(editor, btn) {
  const t = tableAt(editor.state);
  if (!t) return;
  const width = Math.max(...t.grid.map((r) => r.length));
  const col = t.col >= 0 ? t.col : width - 1;
  const last = t.grid.length - 1;
  const hasTotal = last > t.body && totalRow(t.grid[last]);
  const current = t.grid.slice(t.body, hasTotal ? last : undefined).map((r) => r[col]).find(isFormula) || '';
  const { sumPicker } = await import('../calcpick.js');
  const fmtNow = t.fmts.slice(t.body).map((r) => r[col]).find(Boolean) || '';
  const pick = await sumPicker(btn, { cols: width, col, numeric: numericCols(t), current, total: hasTotal, fmt: fmtNow, onFormat: (f) => setColumnFmt(editor, col, f) });
  if (!pick) return;
  const st = editor.state;
  const tr = st.tr;
  if ('total' in pick) {
    if (pick.total) {
      const nums = new Set(numericCols(t, true));
      const cells = Array.from({ length: width }, (_, c) => {
        const text = nums.has(c) ? `=SUM(${colLetter(c)})` : c === 0 ? 'Total' : '';
        return st.schema.nodes.tableCell.create(null, para(st.schema, text));
      });
      tr.insert(t.pos + t.node.nodeSize - 1, st.schema.nodes.tableRow.create(null, cells));
    } else {
      let off = 1;
      for (let i = 0; i < last; i++) off += t.node.child(i).nodeSize;
      tr.delete(t.pos + off, t.pos + off + t.node.child(last).nodeSize);
    }
    editor.view.dispatch(tr);
    editor.commands.focus();
    return;
  }
  let kept = 0;
  const end = hasTotal ? last - 1 : last;
  for (let r = end; r >= t.body; r--) {
    const cl = t.cells[r][col];
    if (!cl) continue;
    const was = cl.node.textContent.trim();
    if (was && !isFormula(was)) { kept++; continue; }
    const at = t.pos + cl.off;
    tr.replaceWith(at + 1, at + cl.node.nodeSize - 1, para(st.schema, pick.f));
  }
  const head = t.header && t.cells[0][col];
  if (head && pick.name && !head.node.textContent.trim()) {
    const at = t.pos + head.off;
    tr.replaceWith(at + 1, at + head.node.nodeSize - 1, para(st.schema, pick.name));
  }
  if (tr.docChanged) editor.view.dispatch(tr);
  if (kept) toast(`Kept what was already in ${kept} cell${kept === 1 ? '' : 's'} of column ${colLetter(col)}`);
}

// "Show as" for a column: every cell under the header keeps it, so answers
// copied down and new rows look the same.
function setColumnFmt(editor, col, f) {
  const t = tableAt(editor.state);
  if (!t) return;
  const tr = editor.state.tr;
  for (let r = t.body; r < t.cells.length; r++) {
    const cl = t.cells[r][col];
    if (cl) tr.setNodeMarkup(t.pos + cl.off, undefined, { ...cl.node.attrs, fmt: f || null });
  }
  if (tr.docChanged) editor.view.dispatch(tr);
}

// Sort the rows under the header (a last row of totals stays last) by the
// column the cursor is in: numbers and answers by size, words A to Z.
export function sortTable(editor, down = false) {
  const t = tableAt(editor.state);
  if (!t || t.col < 0) return false;
  const last = t.grid.length - 1;
  const end = last > t.body && totalRow(t.grid[last]) ? last - 1 : last;
  if (end - t.body < 1) return false;
  const res = t.grid.some((l) => l.some(isFormula)) ? evalGrid(t.grid, { body: t.body }) : null;
  const key = (r) => {
    const x = res?.[r]?.[t.col];
    const text = x ? x.text : t.grid[r][t.col] || '';
    const n = x ? (x.v ?? parseNum(text)?.v) : parseNum(text)?.v;
    return { n: Number.isFinite(n) ? n : null, s: String(text).trim().toLowerCase() };
  };
  const idx = [];
  for (let r = t.body; r <= end; r++) idx.push({ r, k: key(r) });
  idx.sort((a, b) => {
    const A = a.k; const B = b.k;
    if (!A.s !== !B.s) return A.s ? -1 : 1; // empty rows last
    let d = A.n != null && B.n != null ? A.n - B.n : A.n != null ? -1 : B.n != null ? 1 : A.s.localeCompare(B.s, undefined, { numeric: true });
    if (down) d = -d;
    return d || a.r - b.r;
  });
  const rows = [];
  t.node.forEach((row) => rows.push(row));
  const order = [...rows.slice(0, t.body), ...idx.map((x) => rows[x.r]), ...rows.slice(end + 1)];
  if (order.every((row, k) => row === rows[k])) return true;
  const table = t.node.type.create(t.node.attrs, order, t.node.marks);
  editor.view.dispatch(editor.state.tr.replaceWith(t.pos, t.pos + t.node.nodeSize, table));
  return true;
}

// Move the row the cursor is in up (-1) or down (+1) a place, under the
// header. Single cells named in the table's sums follow the row (=B3 -> =B4).
export function moveRow(editor, dir) {
  const t = tableAt(editor.state);
  if (!t || t.row < t.body) return false;
  // A total row at the bottom stays there (like sorting), so it keeps adding up every row.
  const last = t.grid.length - 1;
  const end = last > t.body && totalRow(t.grid[last]) ? last - 1 : last;
  const to = t.row + dir;
  if (t.row > end || to < t.body || to > end) return false;
  const schema = editor.state.schema;
  const rows = [];
  t.node.forEach((row) => rows.push(row));
  [rows[t.row], rows[to]] = [rows[to], rows[t.row]];
  const fix = (cell) => {
    const f = cell.textContent.trim();
    if (!isFormula(f)) return cell;
    const g = swapRowRefs(f, t.row + 1, to + 1);
    return g === f ? cell : cell.type.create(cell.attrs, para(schema, g), cell.marks);
  };
  const order = rows.map((row) => {
    const cells = [];
    row.forEach((cell) => cells.push(fix(cell)));
    return row.type.create(row.attrs, cells, row.marks);
  });
  const table = t.node.type.create(t.node.attrs, order, t.node.marks);
  const tr = editor.state.tr.replaceWith(t.pos, t.pos + t.node.nodeSize, table);
  // The cursor goes with the row.
  const g = tableGrid(table);
  const cl = g.cells[to]?.[Math.max(0, t.col)] || g.cells[to]?.[0];
  if (cl) tr.setSelection(TextSelection.near(tr.doc.resolve(cellText(t.pos + cl.off))));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
  return true;
}

// Set the width of column `col` (in screen pixels) in the table at `tablePos`;
// null clears every column (even widths). Merged cells keep a width per
// column they cover.
function setColWidth(view, tablePos, col, w) {
  const table = view.state.doc.nodeAt(tablePos);
  if (!table || table.type.name !== 'table') return;
  const tr = view.state.tr;
  table.forEach((row, rOff) => {
    let c = 0;
    row.forEach((cell, cOff) => {
      const span = cell.attrs.colspan || 1;
      const at = tablePos + 2 + rOff + cOff;
      if (w == null) {
        if (cell.attrs.colwidth) tr.setNodeMarkup(at, undefined, { ...cell.attrs, colwidth: null });
      } else if (col >= c && col < c + span) {
        const cw = (cell.attrs.colwidth || Array(span).fill(0)).slice();
        cw[col - c] = w;
        tr.setNodeMarkup(at, undefined, { ...cell.attrs, colwidth: cw });
      }
      c += span;
    });
  });
  if (tr.docChanged) view.dispatch(tr);
}
export function evenColumns(editor) {
  const t = tableAt(editor.state);
  if (!t) return false;
  const any = t.cells.some((line) => line.some((cl) => cl?.node.attrs.colwidth?.some((x) => x > 0)));
  if (any) setColWidth(editor.view, t.pos, 0, null);
  return any;
}

// The handle on a column's line (shown while the cursor is in the table):
// drag it with a finger, the Pencil or a mouse to make the column wider or
// narrower. The column's own width is set; columns without one share the rest.
function colGrip(ext, col) {
  const g = document.createElement('span');
  g.className = 'tt-grip';
  g.contentEditable = 'false';
  g.setAttribute('role', 'separator');
  g.setAttribute('aria-label', `Column ${colLetter(col)} width`);
  g.addEventListener('pointerdown', (e) => {
    const view = ext.editor?.view;
    const tableEl = g.closest('table');
    const cell = g.closest('td, th');
    if (!view || !tableEl || !cell) return;
    e.preventDefault();
    e.stopPropagation();
    const cols = [...tableEl.querySelectorAll('colgroup > col')];
    const colEl = cols[col];
    const n = cols.length;
    const room = (tableEl.parentElement?.clientWidth || tableEl.offsetWidth) - (n - 1) * 48;
    const start = e.clientX;
    // A cell spanning columns: this column's share of it.
    const w0 = colEl?.getBoundingClientRect().width || cell.getBoundingClientRect().width / (Number(cell.getAttribute('colspan')) || 1);
    let w = w0;
    g.setPointerCapture?.(e.pointerId);
    g.classList.add('on');
    const move = (ev) => {
      w = Math.round(Math.max(48, Math.min(Math.max(48, room), w0 + ev.clientX - start)));
      if (colEl) colEl.style.width = `${w}px`;
    };
    const up = () => {
      g.removeEventListener('pointermove', move);
      g.removeEventListener('pointerup', up);
      g.removeEventListener('pointercancel', up);
      g.classList.remove('on');
      if (Math.abs(w - w0) < 2) return;
      let pos = null;
      try { pos = view.posAtDOM(tableEl, 0); } catch { /* gone */ }
      if (pos == null) return;
      const $p = view.state.doc.resolve(pos);
      for (let d = $p.depth; d >= 0; d--) if ($p.node(d).type.name === 'table') { setColWidth(view, d ? $p.before(d) : 0, col, w); return; }
    };
    g.addEventListener('pointermove', move);
    g.addEventListener('pointerup', up);
    g.addEventListener('pointercancel', up);
  });
  return g;
}

function tableBarDom(ext) {
  const bar = document.createElement('div');
  bar.className = 'tt-bar';
  bar.contentEditable = 'false';
  bar.innerHTML = `<button type="button" class="tt-b" data-tt="row" aria-label="Add a row">${icons.plus({ size: 15 })}Row</button>`
    + `<button type="button" class="tt-b" data-tt="col" aria-label="Add a column">${icons.plus({ size: 15 })}Column</button>`
    + '<button type="button" class="tt-b" data-tt="sum" aria-label="Work out a column: difference, total and more"><span class="tt-fx" aria-hidden="true">=</span>Work it out</button>'
    + `<button type="button" class="tt-b tt-i" data-tt="up" aria-label="Move row up">${icons.up({ size: 16 })}</button>`
    + `<button type="button" class="tt-b tt-i" data-tt="down" aria-label="Move row down">${icons.down({ size: 16 })}</button>`
    + `<button type="button" class="tt-b" data-tt="more" aria-label="More table options">${icons.more({ size: 15 })}</button>`;
  // Keep the cursor in the table for mouse clicks (touch taps must keep their click).
  bar.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') e.preventDefault(); });
  tooltips(bar);
  bar.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-tt]');
    const editor = ext.editor;
    if (!b || !editor?.isEditable) return;
    e.preventDefault();
    const kind = b.dataset.tt;
    if (kind === 'row') addRowEnd(editor);
    else if (kind === 'col') addColEnd(editor);
    else if (kind === 'sum') await workItOut(editor, b);
    else if (kind === 'up' || kind === 'down') {
      const t = tableAt(editor.state);
      if (!moveRow(editor, kind === 'up' ? -1 : 1)) {
        const last = t ? t.grid.length - 1 : -1;
        const total = t && last > t.body && totalRow(t.grid[last]);
        toast(t && t.row >= 0 && t.row < t.body ? 'The header row stays at the top.'
          : total && t.row === last ? 'The total row stays at the bottom.'
            : `This row is already at the ${kind === 'up' ? 'top' : 'bottom'}.`);
      }
    }
    else (await import('./toolbar.js')).tableMenu(editor, b);
  });
  return bar;
}

function tableDecos(st, ext) {
  const editable = !!ext.editor?.isEditable;
  const list = tableCalcs(st.doc);
  if (!list.length) return DecorationSet.empty;
  const head = st.selection.head;
  const decos = [];
  const span = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; s.contentEditable = 'false'; return s; };
  for (const t of list) {
    const tEnd = t.pos + t.node.nodeSize;
    if (editable && head > t.pos && head < tEnd) {
      decos.push(Decoration.node(t.pos, tEnd, { class: 'tt-on' }));
      const width = Math.max(...t.grid.map((l) => l.length));
      t.cells[0].forEach((cl, c) => {
        if (!cl) return;
        decos.push(Decoration.node(t.pos + cl.off, t.pos + cl.off + cl.node.nodeSize, { class: 'tt-col', 'data-col': colLetter(c) }));
        // A handle on the line at the right of this cell (not the table's edge).
        const last = c + (cl.node.attrs.colspan || 1) - 1;
        if (last < width - 1) decos.push(Decoration.widget(t.pos + cl.off + 1, () => colGrip(ext, last), { side: -1, key: `tt-grip-${last}`, ignoreSelection: true, stopEvent: () => true }));
      });
      decos.push(Decoration.widget(tEnd, () => tableBarDom(ext), { side: -1, key: 'tt-bar', ignoreSelection: true, stopEvent: () => true }));
    }
    if (!t.res) continue;
    t.cells.forEach((line, r) => line.forEach((cl, c) => {
      const x = t.res[r]?.[c];
      if (!cl || !x) return;
      const from = t.pos + cl.off;
      const to = from + cl.node.nodeSize;
      const title = x.error ? ERRORS[x.error] : '';
      if (editable && head > from && head < to) {
        decos.push(Decoration.node(from, to, { class: 'tc-cell tc-editing' }));
        const shown = x.error ? `? ${ERRORS[x.error]}` : x.text ? `= ${x.text}` : '';
        if (shown) decos.push(Decoration.widget(to - 2, () => span('tc-preview', shown), { side: 1, key: `tcp:${shown}`, ignoreSelection: true }));
      } else {
        decos.push(Decoration.node(from, to, { class: x.error ? 'tc-cell tc-err' : 'tc-cell', title: title || cl.node.textContent }));
        decos.push(Decoration.inline(from + 1, to - 1, { class: 'tc-hide' }));
        decos.push(Decoration.widget(from + 2, () => span('tc-val', x.text), { side: -1, key: `tcv:${x.text}`, ignoreSelection: true }));
      }
    }));
  }
  return DecorationSet.create(st.doc, decos);
}

const calcKey = new PluginKey('tableCalc');
const TableCalc = Extension.create({
  name: 'tableCalc',
  addProseMirrorPlugins() {
    const ext = this;
    const handled = new WeakSet();
    const cellAround = ($p) => { for (let d = $p.depth; d > 0; d--) if (CELL.has($p.node(d).type.name)) return { pos: $p.before(d), node: $p.node(d) }; return null; };
    // Which table and cells (by place, not position) a fill wrote, for Undo.
    const undoFill = (view, where) => {
      const t = tableCalcs(view.state.doc)[where.table];
      if (!t) return;
      const tr = view.state.tr;
      for (const r of [...where.rows].sort((a, b) => b - a)) {
        const cl = t.cells[r]?.[where.col];
        if (!cl || cl.node.textContent.trim() !== where.f) continue;
        const at = t.pos + cl.off;
        tr.replaceWith(at + 1, at + cl.node.nodeSize - 1, para(view.state.schema, ''));
      }
      if (tr.docChanged) view.dispatch(tr);
    };
    const fillDown = (view, visit) => {
      if (!view.editable) return;
      const st = view.state;
      const cell = st.doc.nodeAt(visit.pos);
      if (!cell || !CELL.has(cell.type.name)) return;
      const f = cell.textContent.trim();
      if (!isFormula(f) || f === visit.start.trim() || !sameRow(f)) return;
      const list = tableCalcs(st.doc);
      const ti = list.findIndex((t) => visit.pos > t.pos && visit.pos < t.pos + t.node.nodeSize);
      const t = list[ti];
      if (!t) return;
      let row = -1;
      let col = -1;
      t.cells.forEach((line, r) => line.forEach((cl, c) => { if (t.pos + cl.off === visit.pos) { row = r; col = c; } }));
      if (row < t.body) return;
      const last = t.grid.length - 1;
      const end = totalRow(t.grid[last]) && last > row ? last - 1 : last;
      const tr = st.tr;
      const rows = [];
      for (let r = end; r > row; r--) {
        const cl = t.cells[r]?.[col];
        if (!cl || cl.node.textContent.trim()) continue;
        const at = t.pos + cl.off;
        tr.replaceWith(at + 1, at + cl.node.nodeSize - 1, para(st.schema, f));
        if (cell.attrs.fmt && !cl.node.attrs.fmt) tr.setNodeMarkup(at, undefined, { ...cl.node.attrs, fmt: cell.attrs.fmt });
        rows.push(r);
      }
      if (!rows.length) return;
      view.dispatch(tr);
      const where = { table: ti, col, rows, f };
      toast(`Worked out for every row of column ${colLetter(col)}`, { action: { label: 'Undo', run: () => undoFill(view, where) } });
    };
    const later = (view, visit) => setTimeout(() => { try { if (!view.isDestroyed) fillDown(view, visit); } catch { /* editor closed */ } }, 0);
    return [new Plugin({
      key: calcKey,
      state: {
        init: () => ({ cur: null, left: null }),
        apply(tr, v, _old, st) {
          const cur = v.cur && { ...v.cur, pos: tr.mapping.map(v.cur.pos) };
          const c = cellAround(st.selection.$head);
          if (cur && c && c.pos === cur.pos) return { cur, left: null };
          return { cur: c ? { pos: c.pos, start: c.node.textContent } : null, left: cur };
        },
      },
      // A new row (Tab in the last cell, Row, Row above/below) gets the
      // row-by-row sums of the row next to it.
      appendTransaction(trs, old, st) {
        if (!trs.some((x) => x.docChanged)) return null;
        const $h = st.selection.$head;
        let d = $h.depth;
        while (d > 0 && $h.node(d).type.name !== 'table') d--;
        if (!d) return null;
        const pNew = $h.before(d);
        const tNew = $h.node(d);
        let pOld = pNew;
        for (let i = trs.length - 1; i >= 0; i--) pOld = trs[i].mapping.invert().map(pOld);
        const tOld = old.doc.nodeAt(pOld);
        if (!tOld || tOld.type.name !== 'table' || tNew.childCount !== tOld.childCount + 1) return null;
        const gN = tableGrid(tNew);
        const gO = tableGrid(tOld);
        let i = 0;
        while (i < gO.grid.length && gO.grid[i].join('\u0001') === gN.grid[i].join('\u0001')) i++;
        const line = gN.grid[i];
        if (!line || line.some((x) => x.trim()) || i < gN.body) return null;
        const src = gN.grid[i - 1 >= gN.body ? i - 1 : i + 1];
        if (!src) return null;
        const tr = st.tr;
        for (let c = gN.cells[i].length - 1; c >= 0; c--) {
          const f = (src[c] || '').trim();
          const cl = gN.cells[i][c];
          if (!cl || !isFormula(f) || !sameRow(f)) continue;
          const at = pNew + cl.off;
          tr.replaceWith(at + 1, at + cl.node.nodeSize - 1, para(st.schema, f));
        }
        // "Show as" too, for every column that has it.
        const srcFmt = gN.fmts[i - 1 >= gN.body ? i - 1 : i + 1] || [];
        for (let c = gN.cells[i].length - 1; c >= 0; c--) {
          const cl = gN.cells[i][c];
          if (!cl || !srcFmt[c]) continue;
          const at = tr.mapping.map(pNew + cl.off);
          const node = tr.doc.nodeAt(at);
          if (node) tr.setNodeMarkup(at, undefined, { ...node.attrs, fmt: srcFmt[c] });
        }
        return tr.docChanged ? tr : null;
      },
      view: () => ({
        update(view) {
          const s = calcKey.getState(view.state);
          if (s?.left && !handled.has(s.left)) { handled.add(s.left); later(view, s.left); }
        },
      }),
      props: {
        decorations(st) { return tableDecos(st, ext); },
        handleDOMEvents: {
          blur(view) {
            const s = calcKey.getState(view.state);
            if (s?.cur) { const was = s.cur; later(view, { ...was }); was.start = view.state.doc.nodeAt(was.pos)?.textContent ?? was.start; }
            return false;
          },
        },
      },
    })];
  },
});

export function extensions({ placeholder = 'Write, or type / for styles' } = {}) {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: true, defaultProtocol: 'https', protocols: ['http', 'https', 'mailto'], isAllowedUri: (url) => /^(https?:|mailto:)/i.test(url), HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
    }),
    TaskList,
    TaskItemX,
    TaskIds,
    AutoDue,
    Table.configure({ resizable: false }),
    TableRow,
    ShadedHeader,
    ShadedCell,
    TableCalc,
    TextStyle,
    ToneColor,
    FontFamily,
    FontSize,
    ToneHighlight.configure({ multicolor: true }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Indent,
    Placeholder.configure({ placeholder }),
    Callout,
    PostIt,
    LabelChip,
    HashLabels,
    Sticker,
    DueDate,
    ImageFile,
    PageBreak,
    WikiLinks,
    Suggest,
  ];
}

// ---- Markdown in, document out ---------------------------------------------------

// Turn a Markdown body (old notes, captures, Claude replies) into a document.
export function mdToDoc(md) {
  const html = mdToHtml(md || '');
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const root = tpl.content;
  // Checkbox lists become checklists.
  root.querySelectorAll('li').forEach((li) => {
    const box = li.querySelector(':scope > input[type=checkbox], :scope > p > input[type=checkbox]');
    if (!box) return;
    li.setAttribute('data-type', 'taskItem');
    li.setAttribute('data-checked', box.checked ? 'true' : 'false');
    box.remove();
    li.parentElement?.setAttribute('data-type', 'taskList');
  });
  // "> [!label]" blocks become callouts or post-its.
  const labels = state.config?.labels || [];
  root.querySelectorAll('blockquote').forEach((bq) => {
    const first = bq.firstElementChild;
    const m = first?.innerHTML.match(/^\s*\[!([\w -]+)\]\s*(<br>)?/i);
    if (!m) return;
    first.innerHTML = first.innerHTML.slice(m[0].length);
    if (!first.textContent.trim() && !first.querySelector('*')) first.remove();
    const name = m[1].trim().toLowerCase();
    const div = document.createElement('div');
    if (name === 'post-it') div.setAttribute('data-postit', 'yellow');
    else div.setAttribute('data-callout', labels.find((l) => l.name.toLowerCase() === name || l.id === name)?.id || 'important');
    while (bq.firstChild) div.appendChild(bq.firstChild);
    if (!div.children.length) div.appendChild(document.createElement('p'));
    bq.replaceWith(div);
  });
  // "📅 2026-11-08" becomes a due-date chip.
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const hits = [];
  while (walker.nextNode()) if (/📅\s?\d{4}-\d{2}-\d{2}/.test(walker.currentNode.nodeValue)) hits.push(walker.currentNode);
  for (const t of hits) {
    const frag = document.createDocumentFragment();
    let last = 0;
    const re = /📅\s?(\d{4}-\d{2}-\d{2})/g;
    let m;
    while ((m = re.exec(t.nodeValue))) {
      frag.append(t.nodeValue.slice(last, m.index));
      const span = document.createElement('span');
      span.setAttribute('data-due', m[1]);
      frag.append(span);
      last = m.index + m[0].length;
    }
    frag.append(t.nodeValue.slice(last));
    t.replaceWith(frag);
  }
  // "#Name" of a label you have becomes that label (the Markdown copy of a
  // note writes labels this way). Unknown #words stay words.
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const tags = [];
  while (tw.nextNode()) {
    const t = tw.currentNode;
    if (t.parentElement?.closest('code, pre, a')) continue;
    if (/(^|[\s(])#\p{L}/u.test(t.nodeValue)) tags.push(t);
  }
  for (const t of tags) {
    const re = /(^|[\s(])#(\p{L}[\p{L}\p{N}_-]{1,30})(?![\p{L}\p{N}_-])/gu;
    const frag = document.createDocumentFragment();
    let last = 0;
    let m;
    let any = false;
    while ((m = re.exec(t.nodeValue))) {
      const l = findLabel(m[2]);
      if (!l) continue;
      any = true;
      frag.append(t.nodeValue.slice(last, m.index + m[1].length));
      const span = document.createElement('span');
      span.setAttribute('data-label', l.id);
      frag.append(span);
      last = m.index + m[0].length;
    }
    if (!any) continue;
    frag.append(t.nodeValue.slice(last));
    t.replaceWith(frag);
  }
  const div = document.createElement('div');
  div.appendChild(root.cloneNode(true));
  return generateJSON(div.innerHTML, extensions());
}

export const noteDoc = (n) => n.doc || mdToDoc(n.body || '');

// Add Markdown (from a Claude reply) to the end of a note, keeping its formatting.
export function appendMarkdown(n, md) {
  const doc = structuredClone(noteDoc(n));
  doc.content = [...(doc.content || []), ...(mdToDoc(md).content || [])];
  return { doc, body: docToMarkdown(doc, labelMap(state.config)) };
}

// ---- The editor -----------------------------------------------------------------

// Put pictures into a typed note: each is made smaller, encrypted and stored
// like a picture added with Insert > Image. `pos` is where (else the cursor).
export async function insertImageFiles(editor, files, { sealed = false, pos = null } = {}) {
  let added = 0;
  for (const f of files) {
    try {
      const img = await compressImage(f);
      const fileId = await V.addFile(img.bytes, { sealed });
      const node = { type: 'imageFile', attrs: { fileId, w: img.w, h: img.h } };
      // A picture (or other block) is selected: go after it rather than replace it.
      const sel = editor.state.selection;
      if (typeof pos !== 'number' && sel.node) pos = sel.to;
      if (typeof pos === 'number') { editor.chain().focus().insertContentAt(pos, node).run(); pos = null; }
      else editor.chain().focus().insertContent(node).run();
      added++;
    } catch { toast(`Couldn’t add ${f.name || 'that picture'}.`); }
  }
  return added;
}

// images: { sealed() } lets pictures be pasted (Ctrl/Cmd+V) or dropped in.
export function createRichEditor(el, { doc, editable = false, placeholder, onChange, onOpenLink, pickLabel, pickDate, font, images = null } = {}) {
  let editor = null;
  const takeImages = (files, pos) => { insertImageFiles(editor, files, { sealed: !!images.sealed?.(), pos }); return true; };
  editor = new Editor({
    element: el,
    extensions: extensions({ placeholder }),
    content: doc || { type: 'doc', content: [{ type: 'paragraph' }] },
    editable,
    editorProps: {
      attributes: { class: 'rich', spellcheck: 'true', autocapitalize: 'sentences' },
      handlePaste: (view, event) => {
        const files = images && imagesIn(event.clipboardData);
        return files?.length ? takeImages(files) : false;
      },
      handleDrop: (view, event) => {
        const files = images && imagesIn(event.dataTransfer);
        if (!files?.length) return false;
        event.preventDefault();
        return takeImages(files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos ?? null);
      },
    },
    onUpdate: ({ editor: ed }) => onChange?.(ed.getJSON()),
  });
  // Ticking a checkbox while reading (not editing): the box changes on screen
  // but the editor leaves the note alone, so nothing was saved. Change the
  // note here; onChange then saves it like any other edit.
  el.addEventListener('change', (e) => {
    const box = e.target;
    if (editor.isEditable || box?.type !== 'checkbox') return;
    const li = box.closest('li[data-checked]');
    if (!li || !editor.view.dom.contains(li)) return;
    let pos = null;
    try { pos = editor.view.posAtDOM(li, 0) - 1; } catch { return; }
    const node = pos >= 0 ? editor.state.doc.nodeAt(pos) : null;
    if (node?.type.name !== 'taskItem' || node.attrs.checked === box.checked) return;
    editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, checked: box.checked }));
  });
  editor.storage.wikiLinks.open = onOpenLink || null;
  editor.storage.callout.pick = pickLabel || null;
  editor.storage.dueDate.pick = pickDate || null;
  if (font) el.style.setProperty('--note-font', fontCss(font));
  return editor;
}

export const markdownOf = (doc) => docToMarkdown(doc, labelMap(state.config));
