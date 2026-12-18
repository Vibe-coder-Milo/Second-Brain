// "Work it out": the little menu that puts a sum in a table column, shared by
// typed tables (rich.js) and handwritten tables (inknote.js). It offers the
// usual sums from the columns with numbers (difference, add, multiply,
// divide), a box to write your own (=A-B), and a total row.

import { html } from './util.js';
import { popover } from './ui.js';
import { colLetter } from './tablecalc.js';

// cols: how many columns; col: the column to fill; numeric: columns that hold
// numbers; current: the sum it has now; total: whether there's a total row.
// pickCol: letters to choose another column; clear: offer to stop working
// the column out. Resolves to { f, name } (a sum for the column), { col }
// (another column chosen), { clear: true }, { total: true|false }, or null.
export function sumPicker(anchor, { cols, col, numeric = [], current = '', total = null, here = 'column', pickCol = false, clear = false }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; resolve(v); p.close(); };
    const L = colLetter(col);
    const others = numeric.filter((c) => c !== col);
    const left = others.filter((c) => c < col);
    const pick = left.length >= 2 ? left.slice(-2) : others.length >= 2 ? others.slice(0, 2) : [0, 1].map((c) => (c >= col ? c + 1 : c));
    const [a, b] = pick.map(colLetter);
    const quick = cols > 1 && a !== L && b !== L ? [
      [`=${a}-${b}`, `${a} − ${b}`, 'Difference'],
      [`=${b}-${a}`, `${b} − ${a}`, 'Difference'],
      [`=${a}+${b}`, `${a} + ${b}`, 'Total'],
      [`=${a}*${b}`, `${a} × ${b}`, 'Amount'],
      [`=${a}/${b}`, `${a} ÷ ${b}`, 'Ratio'],
    ] : [];
    const p = popover(anchor, `${html`<div class="pop-head">Work out ${here} ${L}</div>
      ${pickCol && cols > 1 ? html`<div class="pop-row calc-cols" role="group" aria-label="Column">${Array.from({ length: cols }, (_, c) => html`<button type="button" class="calc-col ${c === col ? 'on' : ''}" data-col="${c}" aria-pressed="${c === col ? 'true' : 'false'}">${colLetter(c)}</button>`)}</div>` : ''}
      ${quick.length ? html`<div class="calc-quick">${quick.map(([f, shown, name], i) => html`<button type="button" class="pop-item" data-q="${i}" data-f="${f}" data-name="${name}"><strong>${shown}</strong><span class="muted">${name}</span></button>`)}</div>` : ''}
      <form class="calc-own" data-own><label for="calc-f">Or write your own</label>
        <div class="calc-row"><input id="calc-f" class="calc-f" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${current || '='}" placeholder="=A-B" aria-describedby="calc-hint"><button type="submit" class="btn btn-sm">Use</button></div>
        <p class="hint" id="calc-hint">Letters are columns: =A-B works out every row, =SUM(A) adds up the column above.</p></form>
      ${total != null ? html`<button type="button" class="pop-item" data-total>${total ? 'Remove the total row' : 'Add a total row'}</button>` : ''}
      ${clear ? html`<button type="button" class="pop-item danger" data-clear>Stop working out column ${L}</button>` : ''}`}`, { label: 'Work it out', width: 300, keepFocus: false, onClose: () => { if (!done) { done = true; resolve(null); } } });
    p.el.querySelectorAll('[data-q]').forEach((btn) => { btn.onclick = () => finish({ f: btn.dataset.f, name: btn.dataset.name }); });
    const own = p.el.querySelector('[data-own]');
    own.onsubmit = (e) => {
      e.preventDefault();
      let f = own.querySelector('input').value.trim();
      if (!f || f === '=') return;
      if (!f.startsWith('=')) f = `=${f}`;
      finish({ f: f.toUpperCase().replace(/\s+/g, ''), name: '' });
    };
    p.el.querySelectorAll('[data-col]').forEach((btn) => { btn.onclick = () => { if (Number(btn.dataset.col) !== col) finish({ col: Number(btn.dataset.col) }); }; });
    const cl = p.el.querySelector('[data-clear]');
    if (cl) cl.onclick = () => finish({ clear: true });
    const t = p.el.querySelector('[data-total]');
    if (t) t.onclick = () => finish({ total: !total });
  });
}
