// Today: the week at a glance, what's due, today's note, and what you captured.

import { html, raw, $, toast, debounce, fmtTime, fmtDate, firstLine, plainError } from '../util.js';
import { editGuard, showDoc } from '../editguard.js';
import * as V from '../vault.js';
import { state } from '../vault.js';
import { displayTitle, regionColors, kindName, textFor } from '../model.js';
import { applyTextDefaults } from '../theme.js';
import { onThisDay, worthAnotherLook } from '../resurface.js';
import { icons } from '../icons.js';
import { datePicker, labelPicker, openLinkedTitle, tooltips } from '../ui.js';
import { allTasks, setTask, dailyNote, ensureDaily, addTaskToDaily, isoToday, addDays, isoOf, dueLabel } from '../notework.js';
import { docPlainText, docLabels, findDue } from '../doc.js';
import { noticesHtml, wireNotices } from './notices.js';

const longDay = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

export function taskRowHtml(t, { today = isoToday(), showSource = true } = {}) {
  const n = t.note;
  const nb = n.notebook ? state.notebooks.get(n.notebook) : null;
  const r = state.config.regions.find((x) => x.id === n.region);
  const late = !t.checked && t.due && t.due < today;
  const src = n.daily ? (n.daily === today ? 'Today’s note' : `Daily note, ${longDay(n.daily)}`) : `${nb ? `${nb.title} › ` : ''}${displayTitle(n)}`;
  const href = `#/note/${n.id}${t.page ? `?page=${t.page}` : ''}`;
  const key = `${n.id}|${t.page || ''}|${t.box || ''}|${t.tid}`;
  return html`<li class="task ${t.checked ? 'done' : ''}">
    <button type="button" class="tick" role="checkbox" aria-checked="${t.checked ? 'true' : 'false'}" data-tick="${key}" aria-label="${t.checked ? 'Mark not done' : 'Mark done'}: ${t.text || 'task'}">${t.checked ? raw(icons.check({ size: 16 })) : ''}</button>
    <div class="task-main"><a class="task-text" href="${href}">${t.text || 'Untitled task'}</a>
      ${showSource ? html`<span class="task-src"><span class="dot" style="background:${regionColors(n.inbox ? null : r).dot}"></span><span class="t">${src}</span>${n.kind === 'ink' ? raw(icons.pen({ size: 13 })) : ''}</span>` : ''}</div>
    <button type="button" class="due-pill ${late ? 'late' : t.due === today ? 'today' : t.due ? '' : 'none'}" data-due="${key}">${t.due ? (late ? `Late, ${longDay(t.due)}` : dueLabel(t.due, today)) : 'Set date'}</button>
  </li>`;
}

// Tick boxes and date pills, for any list of tasks rendered with taskRowHtml.
export function bindTaskRows(root, tasks, { onDone } = {}) {
  const find = (key) => tasks.find((t) => `${t.note.id}|${t.page || ''}|${t.box || ''}|${t.tid}` === key);
  root.querySelectorAll('[data-tick]').forEach((b) => {
    b.onclick = async () => {
      const t = find(b.dataset.tick);
      if (!t) return;
      const checked = !t.checked;
      b.setAttribute('aria-checked', checked ? 'true' : 'false');
      b.innerHTML = checked ? String(icons.check({ size: 16 })) : '';
      b.closest('.task')?.classList.toggle('done', checked);
      try { await setTask(t, { checked }); onDone?.(t, checked); } catch (e) { toast(plainError(e, 'Couldn’t update that task.')); }
    };
  });
  root.querySelectorAll('[data-due]').forEach((b) => {
    b.onclick = async () => {
      const t = find(b.dataset.due);
      if (!t) return;
      const d = await datePicker(b, t.due);
      if (d === undefined) return;
      try { await setTask(t, { due: d }); } catch (e) { toast(plainError(e, 'Couldn’t change the date.')); }
    };
  });
}

// Notes passed over today with "Another" (kept on this device for the day).
const PASS_KEY = 'sb-back-passed';
function passed(iso) {
  try { const v = JSON.parse(localStorage.getItem(PASS_KEY) || '{}'); return v.day === iso ? v.ids || [] : []; } catch { return []; }
}
function pass(iso, id) {
  try { localStorage.setItem(PASS_KEY, JSON.stringify({ day: iso, ids: [...passed(iso), id].slice(-200) })); } catch { /* private mode */ }
}

export function mount(el, params, ctx) {
  let day = params.d || isoToday();
  let editor = null;
  let R = null;
  let bar = null;
  let suggest = null;
  let unfloat = null;
  let dirty = false;
  // Which version of the day's note the editor matches (see editguard.js).
  const guard = editGuard();
  let destroyed = false;

  const weekOf = (iso) => {
    const d = new Date(`${iso}T12:00:00`);
    const mon = addDays(iso, -((d.getDay() + 6) % 7));
    return [...Array(7)].map((_, i) => addDays(mon, i));
  };
  const busy = (iso) => !!dailyNote(iso) || [...state.notes.values()].some((n) => !n.daily && isoOf(n.createdAt) === iso);

  // Before sync stops by surprise: the GitHub key expiring, or no sync for days.
  function drawNotices() {
    const box = $('#t-notices', el);
    if (!box) return;
    box.innerHTML = noticesHtml();
    wireNotices(box, { ctx, redraw: drawNotices });
  }
  function draw() {
    const today = isoToday();
    const d = new Date(`${day}T12:00:00`);
    const isToday = day === today;
    el.innerHTML = `${html`<div class="page today-page">
      <div class="today-head">
        <div><p class="eyebrow">${isToday ? 'Today' : day < today ? 'Looking back' : 'Looking ahead'}</p>
          <h1 class="page-title">${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</h1></div>
        <div class="head-actions">
          ${isToday ? '' : html`<button type="button" class="btn btn-sm" data-day="${today}">Today</button>`}
          <a class="icon-btn" href="#/notes?focus=1" aria-label="Search" data-keys="mod+k">${icons.search()}</a>
          <label class="icon-btn" aria-label="Go to a day">${icons.calendar()}<input type="date" class="sr-only" id="t-jump" value="${day}"></label>
        </div>
      </div>
      <div id="t-notices" class="notices" aria-live="polite"></div>
      <ol class="week" aria-label="Week">${weekOf(day).map((iso) => {
        const x = new Date(`${iso}T12:00:00`);
        return html`<li><button type="button" class="wd ${iso === day ? 'on' : ''} ${iso === today ? 'is-today' : ''}" data-day="${iso}" aria-label="${x.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}" ${iso === day ? raw('aria-current="date"') : ''}>
          <span class="wd-n">${x.toLocaleDateString(undefined, { weekday: 'short' })}</span><span class="wd-d">${x.getDate()}</span><span class="wd-dot ${busy(iso) ? 'on' : ''}"></span></button></li>`;
      })}</ol>
      <div id="t-inbox"></div>
      ${isToday ? html`<div id="t-week"></div>` : ''}
      <section class="today-sec" aria-labelledby="t-due-h">
        <div class="sec-head"><h2 class="section-title" id="t-due-h">${isToday ? 'Due today' : `Due ${longDay(day)}`}</h2><a class="sec-link" href="#/tasks">All tasks</a></div>
        <ul class="task-list" id="t-tasks"></ul>
        <form class="quick-task" id="t-add" novalidate><label class="sr-only" for="t-add-in">New task</label><input id="t-add-in" type="text" placeholder="${isToday ? 'Add a task for today' : `Add a task for ${longDay(day)}`}" autocomplete="off" enterkeyhint="done"><button type="submit" class="btn btn-primary btn-sm">Add</button></form>
      </section>
      <section class="today-sec" aria-labelledby="t-note-h">
        <div class="sec-head"><h2 class="section-title" id="t-note-h">${isToday ? 'Today’s note' : 'That day’s note'}</h2><span id="t-note-link"></span></div>
        <div class="today-note"><div class="rich-host" id="t-rich"></div></div>
      </section>
      <section class="today-sec" aria-labelledby="t-cap-h" id="t-caps-sec">
        <h2 class="section-title" id="t-cap-h">${isToday ? 'Captured today' : 'Captured that day'}</h2>
        <ul class="cap-list" id="t-caps"></ul>
      </section>
      ${isToday ? html`<section class="today-sec" aria-labelledby="t-back-h" id="t-back-sec" hidden>
        <h2 class="section-title" id="t-back-h">From your notes</h2>
        <div id="t-back"></div>
      </section>` : ''}
      <nav class="quick-links" aria-label="More places">
        <a href="#/tasks">${icons.tasks({ size: 20 })}Tasks</a><a href="#/labels">${icons.tag({ size: 20 })}Labels</a><a href="#/highlights">${icons.highlighter({ size: 20 })}Highlights</a><a href="#/notes">${icons.notes({ size: 20 })}All notes</a><a href="#/inbox">${icons.inbox({ size: 20 })}Inbox</a><a href="#/settings">${icons.settings({ size: 20 })}Settings</a>
      </nav>
    </div>
    <div class="fmtbar" id="t-bar" role="toolbar" aria-label="Formatting" hidden></div>`}`;
    tooltips(el.querySelector('.today-head'));
    el.querySelectorAll('[data-day]').forEach((b) => { b.onclick = () => go(b.dataset.day); });
    $('#t-jump', el).onchange = (e) => { if (e.target.value) go(e.target.value); };
    $('#t-add', el).onsubmit = async (e) => {
      e.preventDefault();
      const inp = $('#t-add-in', el);
      const text = inp.value.trim();
      if (!text) return;
      inp.value = '';
      await flush();
      // Words like "tomorrow" or "by Friday" set the due date (else the day shown).
      const said = findDue(text);
      await addTaskToDaily(text, said?.iso || day, day === isoToday() ? isoToday() : day);
      toast(said ? `Added, due ${dueLabel(said.iso)}` : 'Added');
    };
    drawInbox();
    drawTasks();
    drawCaptures();
    drawWeek();
    drawBack();
    drawNotices();
    mountEditor();
  }

  // Old notes coming back: on this day in past years, and one older note worth
  // another look (a fresh one each day; "Another" passes over it for today).
  function drawBack() {
    const box = $('#t-back', el);
    if (!box) return;
    const iso = isoToday();
    const notes = [...state.notes.values()];
    const past = onThisDay(notes, iso).slice(0, 4);
    const pick = worthAnotherLook(notes, iso, { skip: passed(iso), exclude: past.map((p) => p.note.id) })[0];
    $('#t-back-sec', el).hidden = !past.length && !pick;
    const snippet = (n) => firstLine(n.doc ? docPlainText(n.doc) : n.body || n.pdfText || Object.values(n.hw || {}).join(' '), 110);
    box.innerHTML = `${html`
      ${past.length ? html`<div class="back-group"><h3 class="back-h">On this day</h3><ul class="cap-list back-list">${past.map(({ note: n, yearsAgo }) => html`<li><a href="#/note/${n.id}"><span class="time">${yearsAgo === 1 ? '1 year ago' : `${yearsAgo} years ago`}</span><span class="t">${displayTitle(n)}</span>${n.kind === 'ink' ? raw(icons.pen({ size: 14 })) : n.kind === 'board' ? raw(icons.board({ size: 14 })) : ''}</a></li>`)}</ul></div>` : ''}
      ${pick ? html`<div class="back-group"><h3 class="back-h">Worth another look</h3>
        <div class="back-card">
          <a class="back-open" href="#/note/${pick.id}"><span class="t">${displayTitle(pick)}</span>${snippet(pick) && snippet(pick) !== displayTitle(pick) ? html`<span class="s">${snippet(pick)}</span>` : ''}<span class="m">${kindName(pick)}, written ${fmtDate(pick.createdAt)}${pick.updatedAt - pick.createdAt > 864e5 ? `, last changed ${fmtDate(pick.updatedAt)}` : ''}</span></a>
          <button type="button" class="btn btn-sm btn-ghost" data-back-next>Another</button>
        </div></div>` : ''}`}`;
    const next = box.querySelector('[data-back-next]');
    if (next) next.onclick = () => { pass(iso, pick.id); drawBack(); };
  }

  // Your map this week: what's new, what the assistant did, one thing to look at.
  const weekKey = () => { const d = new Date(); const j = new Date(d.getFullYear(), 0, 1); return `${d.getFullYear()}-${Math.ceil(((d - j) / 86400000 + j.getDay() + 1) / 7)}`; };
  const weekHidden = () => { try { return localStorage.getItem('sb-week-hidden') === weekKey(); } catch { return false; } };
  async function drawWeek() {
    const box = $('#t-week', el);
    if (!box) return;
    if (weekHidden() || state.notes.size < 3) { box.innerHTML = ''; return; }
    const A = await import('../mapassist.js');
    if (destroyed || !$('#t-week', el)) return;
    const d = A.weekDigest();
    if (!d) { box.innerHTML = ''; return; }
    box.innerHTML = `${html`<section class="week-card" aria-labelledby="t-week-h">
      <div class="wk-head"><h2 class="section-title" id="t-week-h">${icons.sparkle({ size: 16 })}Your map this week</h2><button type="button" class="icon-btn bare sm" data-wk-hide aria-label="Hide until next week">${icons.close({ size: 16 })}</button></div>
      <ul class="wk-lines">${d.lines.map((l) => html`<li>${l}</li>`)}</ul>
      ${d.tip ? html`<p class="wk-tip">${d.tip.text}</p>` : ''}
      <div class="btn-row"><a class="btn btn-sm" href="#/map">${icons.map({ size: 16 })}Open the map</a></div>
    </section>`}`;
    box.querySelector('[data-wk-hide]').onclick = () => { try { localStorage.setItem('sb-week-hidden', weekKey()); } catch { /* private mode */ } box.innerHTML = ''; };
  }

  function go(iso) {
    flush();
    ctx.navigate(iso === isoToday() ? '#/today' : `#/today?d=${iso}`, { replace: true });
  }

  function drawInbox() {
    const box = $('#t-inbox', el);
    if (!box) return;
    const n = [...state.notes.values()].filter((x) => x.inbox).length;
    box.innerHTML = n && day === isoToday() ? `${html`<a class="inbox-card" href="#/inbox">${icons.inbox()}<span class="grow"><strong>${n} capture${n === 1 ? '' : 's'}</strong> to sort</span>${icons.chevron({ size: 18 })}</a>`}` : '';
  }

  function drawTasks() {
    const box = $('#t-tasks', el);
    if (!box) return;
    const today = isoToday();
    const all = allTasks();
    const list = all.filter((t) => (day === today ? (t.due && t.due <= today && (!t.checked || isoOf(t.doneAt || 0) === today)) : t.due === day))
      .sort((a, b) => (a.checked - b.checked) || String(a.due).localeCompare(String(b.due)));
    box.innerHTML = list.length ? list.map((t) => taskRowHtml(t, { today })).join('') : `${html`<li class="hint task-empty">${day === today ? 'Nothing due today.' : 'Nothing due that day.'}</li>`}`;
    bindTaskRows(box, list);
  }

  function drawCaptures() {
    const box = $('#t-caps', el);
    if (!box) return;
    const regions = state.config.regions;
    const list = [...state.notes.values()].filter((n) => !n.daily && isoOf(n.createdAt) === day).sort((a, b) => a.createdAt - b.createdAt);
    $('#t-caps-sec', el).hidden = !list.length;
    box.innerHTML = list.map((n) => html`<li><a href="#/note/${n.id}"><span class="time">${fmtTime(n.createdAt)}</span><span class="dot" style="background:${regionColors(n.inbox ? null : regions.find((r) => r.id === n.region)).dot}"></span><span class="t">${displayTitle(n)}</span>${n.kind === 'ink' ? raw(icons.pen({ size: 14 })) : n.kind === 'board' ? raw(icons.board({ size: 14 })) : ''}</a></li>`).join('');
  }

  function drawNoteLink() {
    const s = $('#t-note-link', el);
    const n = dailyNote(day);
    if (s) s.innerHTML = n ? `${html`<a class="sec-link" href="#/note/${n.id}">Open</a>`}` : '';
  }

  // ---- The day's note, edited right here ----
  async function mountEditor() {
    const host = $('#t-rich', el);
    if (!host) return;
    R = R || await import('../editor/rich.js');
    if (destroyed || !$('#t-rich', el)) return;
    editor?.destroy();
    const n = dailyNote(day);
    editor = R.createRichEditor(host, {
      doc: n ? R.noteDoc(n) : null,
      editable: true,
      placeholder: 'What happened today? Type / for headings, lists and labels',
      onChange: () => { dirty = true; saveSoon(); },
      onOpenLink: (title) => openLinkedTitle(title, dailyNote(day) || null, ctx.navigate),
      pickLabel: (cb) => labelPicker(host, { title: 'Callout label' }).then(cb),
      pickDate: (cur, cb) => datePicker(host, cur).then((d) => cb(d)),
      images: { sealed: () => false },
    });
    guard.mark(n, editor.getJSON());
    // Today's note keeps the default text from when it was made (a new one: the current default).
    applyTextDefaults(textFor(n, state.config), host);
    editor.on('focus', showBar);
    // Tapping the empty part of the card starts typing at the end.
    host.closest('.today-note').onclick = (e) => { if (editor && !editor.view.dom.contains(e.target)) editor.commands.focus('end'); };
    editor.on('blur', () => setTimeout(() => { if (!editor?.isFocused && !document.querySelector('.popover') && !document.querySelector('.overlay')) hideBar(); }, 150));
    drawNoteLink();
  }

  async function showBar() {
    const b = $('#t-bar', el);
    if (!b || bar) return;
    const T = await import('../editor/toolbar.js');
    if (!editor || bar) return;
    b.hidden = false;
    document.body.classList.add('editing');
    // The size box shows the day's note's size (from the default when it was made).
    bar = T.mountFormatBar(b, editor, { compact: false, hideKeyboard: true, onHideKeyboard: hideBar, baseSize: () => textFor(dailyNote(day), state.config).size });
    suggest = T.attachSuggest(editor, {});
    unfloat = T.floatBar(b);
  }
  function hideBar() {
    bar?.destroy();
    bar = null;
    suggest?.close();
    suggest = null;
    unfloat?.();
    unfloat = null;
    const b = $('#t-bar', el);
    if (b) { b.hidden = true; b.innerHTML = ''; }
    document.body.classList.remove('editing');
  }

  const saveSoon = debounce(() => persist(), 800);
  function bringIn(n) {
    if (!editor || !R) return;
    showDoc(editor, R.noteDoc(n));
    guard.mark(n, editor.getJSON());
  }
  async function flush() { saveSoon.cancel(); await persist(); }
  // Put away: save now, so it syncs as the app goes.
  const onHidden = () => { if (document.visibilityState === 'hidden') flush(); };
  document.addEventListener('visibilitychange', onHidden);
  async function persist() {
    if (!dirty || !editor || !R) return;
    dirty = false;
    const doc = editor.getJSON();
    const n = dailyNote(day);
    try {
      // The day's note changed elsewhere (another device) since the editor last
      // matched it: nothing typed here, show that; typed here, keep both (see
      // editguard.js). A day's note made on another device counts too.
      if (n && guard.theirs(n)) {
        if (!guard.mine(doc)) { bringIn(n); return; }
        guard.mark(n, doc);
        await V.saveConflictCopy(n);
        toast('Today’s note was also changed on another device. That version is in your inbox as a conflict copy.');
      }
      if (!n) {
        if (!docPlainText(doc).trim() && !docLabels(doc).length) return;
        guard.mark(await ensureDaily(day, doc), doc);
      } else {
        const body = R.markdownOf(doc);
        if (JSON.stringify(n.doc) === JSON.stringify(doc)) { guard.mark(n, doc); return; }
        guard.mark(await V.saveNote({ ...n, doc, body }), doc);
      }
      drawNoteLink();
    } catch (e) { toast(plainError(e, 'Couldn’t save today’s note.')); }
  }

  draw();
  const soon = debounce(() => {
    if (destroyed) return;
    drawInbox();
    drawTasks();
    drawCaptures();
    drawNoteLink();
    const n = dailyNote(day);
    // Changed elsewhere: show it, unless words typed here aren't saved yet.
    if (editor && n && R && guard.theirs(n) && !dirty && !guard.mine(editor.getJSON())) bringIn(n);
  }, 200);

  return {
    update(p) {
      const next = p.d || isoToday();
      if (next === day) return;
      flush();
      hideBar();
      day = next;
      draw();
    },
    onEvent(evt) {
      if (['note', 'delete', 'remote', 'sealed', 'config', 'ocr'].includes(evt.type)) soon();
      if (evt.type === 'sync' || evt.type === 'device') drawNotices();
    },
    destroy() {
      destroyed = true;
      document.removeEventListener('visibilitychange', onHidden);
      flush();
      hideBar();
      editor?.destroy();
      editor = null;
    },
  };
}
