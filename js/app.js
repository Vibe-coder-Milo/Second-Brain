// App entry: routing, lock state, and wiring the pieces together.

import * as V from './vault.js';
import { state } from './vault.js';
import { meta } from './db.js';
import { startAutoSync, scheduleSync } from './sync.js';
import { runOcrQueue } from './ocr.js';
import { isWide, toast } from './util.js';
import { applyTheme, applyTextDefaults } from './theme.js';
import { registerSW } from './appupdate.js';
import { closeAllSheets, passphraseSheet, closePopover, openSheet } from './ui.js';
import { renderShell, refreshChrome } from './views/shell.js';
import { renderUnlock, renderOnboarding } from './views/gate.js';
import { openCapture, linkIn } from './views/capture.js';
import * as MapView from './views/map.js';
import * as InboxView from './views/inbox.js';
import * as NotesView from './views/notes.js';
import * as NoteView from './views/note.js';
import * as AskView from './views/ask.js';
import * as ReviewView from './views/review.js';
import * as SettingsView from './views/settings.js';
import * as TodayView from './views/today.js';
import * as DeletedView from './views/deleted.js';
import * as HighlightsView from './views/highlights.js';
import * as SplitView from './views/split.js';
import * as TasksView from './views/tasks.js';
import * as LabelsView from './views/labels.js';
import * as NotebooksView from './views/notebooks.js';

const root = document.getElementById('app');
applyTheme();

// On iPhone and iPad, Safari zooms the whole app in when you tap into small
// text (a text box on a handwritten page, say) and doesn't zoom back out, so
// pages look blurry. maximum-scale stops that; iOS still lets you pinch-zoom.
const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (iOS) document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover');

const NotebookView = { mount: NotebooksView.mountNotebook };
const VIEWS = { today: TodayView, map: MapView, inbox: InboxView, notes: NotesView, note: NoteView, notebooks: NotebooksView, notebook: NotebookView, tasks: TasksView, labels: LabelsView, ask: AskView, review: ReviewView, settings: SettingsView, deleted: DeletedView, highlights: HighlightsView, split: SplitView };
// Which tab or sidebar item lights up for each screen.
const CHROME = { note: 'notes', notebook: 'notebooks' };

let current = { name: null, key: null, inst: null };
let panel = { id: null, inst: null };
let silentHash = null;
let navDepth = 0;

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  let name = parts[0] || 'today';
  if (name === 'note' || name === 'notebook') params.id = decodeURIComponent(parts[1] || (name === 'note' ? 'new' : ''));
  if (!VIEWS[name]) name = 'today';
  return { name, params };
}

const ctx = {
  navigate(hash, { replace = false, silent = false } = {}) {
    if (silent) silentHash = hash;
    if (replace) {
      history.replaceState(null, '', hash);
      if (!silent) route();
    } else {
      navDepth++;
      location.hash = hash;
    }
  },
  back() {
    if (navDepth > 0) { navDepth--; history.back(); } else ctx.navigate('#/today', { replace: true });
  },
  openCapture: (opts = {}) => openCapture(opts, ctx),
  runOcr: () => runOcrQueue().catch(() => {}),
  showPanel(id) {
    const el = document.getElementById('panel');
    if (!el) return;
    el.classList.add('open');
    if (panel.inst && panel.id === id) return;
    panel.inst = NoteView.mount(el, { id, compact: true }, ctx);
    panel.id = id;
    el.scrollTop = 0;
  },
  hidePanel() {
    const el = document.getElementById('panel');
    if (!el) return;
    el.classList.remove('open');
    el.innerHTML = '';
    panel = { id: null, inst: null };
  },
  async unlockSealed() {
    if (state.keys.s) return true;
    if (V.sealedState() === 'none') return false;
    const p = await passphraseSheet({ title: 'Open sealed notes', confirmLabel: 'Open', check: (x) => V.unlockSealed(x) });
    return !!p;
  },
};

let chrome = 'today';
function currentChrome(name, params) {
  if (name === 'note') {
    const n = state.notes.get(params.id);
    if (n?.notebook || params.notebook || params.kind === 'ink' || params.kind === 'board') return 'notebooks';
    if (n?.daily) return 'today';
  }
  return CHROME[name] || name;
}

// A page from the browser: "#/capture?url=&title=&text=" (the bookmark in
// Settings, or a share from the menu, see boot). Opens Capture filled in;
// nothing is saved until Save, so a link from anywhere can't add a note.
function takeShare() {
  if (!/^#\/capture\b/.test(location.hash)) return null;
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  history.replaceState(null, '', '#/today');
  let url = (q.get('url') || '').trim();
  let text = (q.get('text') || '').trim();
  if (!/^https?:\/\//i.test(url)) url = linkIn(text);
  if (url && text.includes(url)) text = text.replace(url, '').replace(/\s{2,}/g, ' ').trim();
  return { url: url.slice(0, 2000), title: (q.get('title') || '').trim().slice(0, 200), text: text.slice(0, 5000) };
}

function route() {
  if (state.status !== 'unlocked') return;
  const share = takeShare();
  if (share) { route(); ctx.openCapture(share); return; }
  if (silentHash && location.hash === silentHash) { silentHash = null; return; }
  silentHash = null;
  closePopover();
  let { name, params } = parseHash();
  const main = document.getElementById('main');
  if (!main) return;
  // Two notes side by side (wide screens): asked for, or the pair you left open.
  if (name === 'note' && params.id !== 'new' && isWide()) {
    const pair = params.beside || SplitView.pairOf(params.id);
    if (pair) {
      if (!params.beside) history.replaceState(null, '', SplitView.besideHash(params.id, pair));
      name = 'split';
      params = { ...params, beside: pair };
    }
  }
  const key = name === 'note' ? `note:${params.id}` : name === 'notebook' ? `notebook:${params.id}` : name;
  if (current.name === name && current.inst?.update && (name !== 'note' || current.key === key || params.id !== 'new')) {
    current.inst.update(params);
    current.key = key;
  } else {
    current.inst?.destroy?.();
    main.innerHTML = '';
    current = { name, key, inst: VIEWS[name].mount(main, params, ctx) || {} };
    if (name !== 'map') window.scrollTo(0, 0);
  }
  chrome = currentChrome(name, params);
  refreshChrome(chrome);
}

function startUnlocked() {
  closeAllSheets();
  renderShell(root);
  route();
  startAutoSync();
  runOcrQueue().catch(() => {});
  startAutoLock();
  startShortcuts();
  // Ask the device to keep this app's storage (your notes) when it runs short
  // of space; without asking, a browser may clear it. Asked at each unlock
  // until granted (Safari decides by how the app is used; no question shown).
  navigator.storage?.persisted?.().then((yes) => yes || navigator.storage.persist()).catch(() => {});
  // Recently deleted: clear out what has been there 30 days (now, and twice a day).
  setTimeout(() => V.purgeBin().catch(() => {}), 3000);
  setInterval(() => V.purgeBin().catch(() => {}), 12 * 3600 * 1000);
  import('./semantic.js').then((S) => S.buildSoon(5000)).catch(() => {});
  import('./organiser.js').then((O) => O.autoSoon(25000)).catch(() => {});
  setTimeout(() => MapView.preloadMap().catch(() => {}), 4000);
  // When meanings are worked out, the assistant can link very alike notes (if asked to).
  let linkTimer = null;
  import('./semantic.js').then((S) => S.onSemantic((st) => {
    if (st.building || !st.total) return;
    clearTimeout(linkTimer);
    linkTimer = setTimeout(() => import('./mapassist.js').then((A) => A.autoLink()).catch(() => {}), 2500);
  })).catch(() => {});
}

// Open a note beside the one in view. From a side of a split, the other side changes.
async function openBeside(btn) {
  const { name, params } = parseHash();
  // The note in view: on its own (#/note/A), or open inside a notebook
  // (#/notebook/B?note=A, as on the iPad), or one side of a split.
  const inBook = name === 'notebook' && params.note;
  const id = name === 'note' ? params.id : inBook ? params.note : null;
  if (!id) return;
  if (id === 'new' || !state.notes.has(id)) { toast('Write something in this note first, then open another beside it.'); return; }
  const side = btn.closest('.split-pane')?.dataset.side || 'a';
  const here = name === 'note' && params.beside && side === 'b' ? params.beside : id;
  let other = btn.dataset.beside;
  if (!other) {
    const { notePicker } = await import('./ui.js');
    other = await notePicker({ title: 'Open beside', exclude: [here] });
  }
  if (!other || other === here) return;
  closeAllSheets();
  if (name === 'note' && params.beside && side === 'b') ctx.navigate(SplitView.besideHash(other, here));
  else ctx.navigate(SplitView.besideHash(here, other));
}

async function boot() {
  // Shared from another app's share menu (Android, Chromebooks: the manifest's
  // share_target opens the app with ?title=&text=&url=): on to Capture.
  const q = new URLSearchParams(location.search);
  if (['url', 'text', 'title'].some((k) => q.has(k))) history.replaceState(null, '', `${location.pathname}#/capture?${q}`);
  registerServiceWorker();
  await V.init();
  V.onLocalChange(() => scheduleSync());
  V.subscribe((evt) => {
    if (evt.type === 'unlock') { applyTextDefaults(state.config?.text); startUnlocked(); return; }
    if (state.status !== 'unlocked') return;
    if (evt.type === 'config' || evt.type === 'remote') applyTextDefaults(state.config?.text);
    current.inst?.onEvent?.(evt);
    panel.inst?.onEvent?.(evt);
    if (['note', 'delete', 'remote', 'sealed', 'config', 'sync'].includes(evt.type)) {
      refreshChrome(chrome);
    }
    if (evt.type === 'remote') runOcrQueue().catch(() => {});
    if (['note', 'remote', 'delete', 'sealed', 'ocr'].includes(evt.type)) import('./semantic.js').then((S) => S.buildSoon(8000)).catch(() => {});
    // New captures land in the inbox; the organiser files them once they settle.
    if (['note', 'remote', 'ocr'].includes(evt.type)) import('./organiser.js').then((O) => O.autoSoon()).catch(() => {});
  });
  window.addEventListener('hashchange', route);
  // Side by side: the button in a note's top bar, and "Beside" next to connections.
  document.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-beside-pick], [data-beside]');
    if (!pick || state.status !== 'unlocked') return;
    e.preventDefault();
    e.stopPropagation();
    openBeside(pick).catch(() => {});
  }, true);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-action]');
    if (!a || state.status !== 'unlocked') return;
    const act = a.dataset.action;
    if (act === 'capture') { e.preventDefault(); ctx.openCapture(); }

    if (act === 'open-sync') { e.preventDefault(); ctx.navigate('#/settings'); }
    if (act === 'toggle-sealed') {
      e.preventDefault();
      if (state.keys.s) { V.lockSealed(); toast('Sealed notes locked'); } else ctx.unlockSealed();
    }
  });
  // Paste an image anywhere (outside text fields) to capture it.
  document.addEventListener('paste', (e) => {
    if (state.status !== 'unlocked' || document.querySelector('.overlay')) return;
    if (e.defaultPrevented) return; // a note took it (pasted into the note)
    if (e.target.closest?.('input, textarea')) return;
    const imgs = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (imgs.length) { e.preventDefault(); ctx.openCapture({ files: imgs }); }
  });

  if (state.status === 'new') renderOnboarding(root);
  else if (state.status === 'locked') await renderUnlock(root);
}

// ---- Keyboard shortcuts (an iPad keyboard or a computer) ---------------------

// ⌘K (Ctrl+K) searches from anywhere; ⌘N makes a typed note (in the notebook
// you're in), or ⌘⌥N where the browser keeps ⌘N for itself; ⌘/ lists them.
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
const K = (k) => (isMac ? `⌘${k}` : `Ctrl+${k}`);
let shortcutsOn = false;
function startShortcuts() {
  if (shortcutsOn) return;
  shortcutsOn = true;
  window.addEventListener('keydown', (e) => {
    if (state.status !== 'unlocked' || e.defaultPrevented || e.isComposing) return;
    if (!(e.metaKey || e.ctrlKey) || e.shiftKey) return;
    if (e.code === 'KeyK' && !e.altKey) { e.preventDefault(); openSearch(); }
    else if (e.code === 'KeyN') { e.preventDefault(); newTypedNote(); }
    else if (e.code === 'Slash' && !e.altKey) { e.preventDefault(); shortcutList(); }
  });
}
function openSearch() {
  closeAllSheets();
  closePopover();
  const focus = (tries = 0) => {
    const q = document.getElementById('nq');
    if (q) { q.focus(); q.select(); } else if (tries < 40) setTimeout(() => focus(tries + 1), 50);
  };
  if (!location.hash.startsWith('#/notes')) location.hash = '#/notes';
  focus();
}
function newTypedNote() {
  closeAllSheets();
  const m = location.hash.match(/^#\/notebook\/([^?/]+)/);
  const nb = m && state.notebooks.get(decodeURIComponent(m[1]));
  if (nb) {
    const q = `notebook=${nb.id}${nb.sections?.[0] ? `&section=${nb.sections[0].id}` : ''}`;
    location.hash = isWide() ? `#/notebook/${nb.id}?note=new&${q}` : `#/note/new?${q}`;
  } else location.hash = '#/note/new';
}
function shortcutList() {
  const rows = [
    [K('K'), 'Search your notes'],
    [`${K('N')} or ${isMac ? '⌘⌥N' : 'Ctrl+Alt+N'}`, 'New typed note (in the notebook you’re in)'],
    [K('/'), 'This list'],
    [`${K('B')} ${K('I')} ${K('U')}`, 'Bold, italic, underline'],
    [`${K('Z')} / ${isMac ? '⌘⇧Z' : 'Ctrl+Shift+Z'}`, 'Undo / redo'],
    ['Tab / Shift+Tab', 'Indent more / less'],
    ['/', 'Styles: headings, lists, labels and more'],
    ['[[', 'Link to another note'],
    ['#name', 'Add a label'],
    ['Esc', 'Close a sheet or menu'],
  ];
  const s = openSheet(`<div class="stack" style="display:flex;flex-direction:column;gap:14px">
    <h2 class="page-title" style="font-size:26px">Keyboard shortcuts</h2>
    <dl class="keys">${rows.map(([k, w]) => `<div><dt><kbd>${k}</kbd></dt><dd>${w}</dd></div>`).join('')}</dl>
    <button class="btn btn-ghost btn-block" type="button" data-cancel>Close</button></div>`, { label: 'Keyboard shortcuts' });
  s.el.querySelector('[data-cancel]').onclick = () => s.close();
}

// ---- Auto-lock -------------------------------------------------------------

let lastActive = Date.now();
let hiddenAt = null;
function startAutoLock() {
  const touch = () => { lastActive = Date.now(); };
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'sb-busy'].forEach((t) => window.addEventListener(t, touch, { passive: true }));
  const limit = () => (state.device?.autoLockMin || 10) * 60000;
  setInterval(() => {
    if (state.status === 'unlocked' && Date.now() - lastActive > limit()) V.lock();
  }, 20000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > limit()) V.lock();
    else touch();
  });
}

// ---- Service worker (offline + home-screen app) ----------------------------

function registerServiceWorker() {
  registerSW();
}

window.addEventListener('resize', () => {
  if (state.status === 'unlocked' && current.name === 'map' && !isWide() && panel.id) ctx.hidePanel();
});

boot().catch((e) => {
  console.error(e);
  root.innerHTML = '<div class="gate"><h1>Something went wrong</h1><p class="muted">Reload the page. If this keeps happening, your browser may be blocking storage (private browsing does this).</p></div>';
});

export { ctx, meta };
