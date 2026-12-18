// "Work it out": the little menu that puts a sum in a table column, shared by
// typed tables (rich.js) and handwritten tables (inknote.js). It offers the
// usual sums from the columns with numbers (difference, add, multiply,
// divide), a box to write your own (=A-B), and a total row.

import { html } from './util.js';
import { popover } from './ui.js';
import { colLetter, FORMATS, readFmt } from './tablecalc.js';

// cols: how many columns; col: the column to fill; numeric: columns that hold
// numbers; current: the sum it has now; total: whether there's a total row.
// pickCol: letters to choose another column; clear: offer to stop working
// the column out; fmt and onFormat: "Show as" for the column's answers,
// changed in place (the menu stays open). Resolves to { f, name } (a sum for the column), { col }
// (another column chosen), { clear: true }, { total: true|false }, or null.
export function sumPicker(anchor, { cols, col, numeric = [], current = '', total = null, here = 'column', pickCol = false, clear = false, fmt = '', onFormat = null }) {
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
      ${onFormat ? html`<div class="calc-fmt"><span class="label">Show answers as</span>
        <div class="calc-chips" data-kinds>${FORMATS.map(([k, name]) => html`<button type="button" class="calc-chip" data-kind="${k}">${name}</button>`)}</div>
        <span class="label">Decimals</span>
        <div class="calc-chips" data-decs>${[['', 'As they come'], ['0', '0'], ['1', '1'], ['2', '2']].map(([d, name]) => html`<button type="button" class="calc-chip" data-dec="${d}">${name}</button>`)}</div></div>` : ''}
      <details class="calc-help"><summary>All the sums you can write</summary>
        <dl>
          <dt>=B-C, =B*C, =B/C, =(B+C)/2</dt><dd>Each row, from its own cells. + − × ÷ and brackets.</dd>
          <dt>=SUM(B), AVERAGE, MIN, MAX, MEDIAN, COUNT, COUNTA, PRODUCT</dt><dd>The cells above in column B. Or a run: =SUM(B2:B6).</dd>
          <dt>=SUMIF(A, "Food", C)</dt><dd>Adds up C where A says Food. Also COUNTIF and AVERAGEIF; conditions like ">100" or "&lt;&gt;Paid".</dd>
          <dt>=IF(D&lt;0, "Over", "OK")</dt><dd>One thing or another. With AND, OR, NOT; = &lt;&gt; &lt; &gt; &lt;= &gt;=.</dd>
          <dt>=ROUND(B, 2), ROUNDUP, ROUNDDOWN, ABS, MOD, POWER, SQRT</dt><dd>Rounding and the like.</dd>
          <dt>=A&amp;" "&amp;B</dt><dd>Puts words together.</dd>
        </dl></details>
      ${total != null ? html`<button type="button" class="pop-item" data-total>${total ? 'Remove the total row' : 'Add a total row'}</button>` : ''}
      ${clear ? html`<button type="button" class="pop-item danger" data-clear>Stop working out column ${L}</button>` : ''}`}`, { label: 'Work it out', width: 300, keepFocus: false, onClose: () => { if (!done) { done = true; resolve(null); } } });
    // Show as: kind and decimals; the chosen ones are marked.
    let f = readFmt(fmt);
    const mark = () => {
      p.el.querySelectorAll('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === f.kind)));
      p.el.querySelectorAll('[data-dec]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dec === (f.dec == null ? '' : String(f.dec)))));
    };
    const send = () => { mark(); onFormat?.(f.kind || f.dec != null ? `${f.kind}:${f.dec ?? ''}` : ''); };
    p.el.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { f = { ...f, kind: b.dataset.kind }; send(); }; });
    p.el.querySelectorAll('[data-dec]').forEach((b) => { b.onclick = () => { f = { ...f, dec: b.dataset.dec === '' ? null : Number(b.dataset.dec) }; send(); }; });
    if (onFormat) mark();
    p.el.querySelectorAll('[data-q]').forEach((btn) => { btn.onclick = () => finish({ f: btn.dataset.f, name: btn.dataset.name }); });
    const own = p.el.querySelector('[data-own]');
    own.onsubmit = (e) => {
      e.preventDefault();
      let typed = own.querySelector('input').value.trim();
      if (!typed || typed === '=') return;
      if (!typed.startsWith('=')) typed = `=${typed}`;
      // Capitals and no spaces, except inside quotes ("Over budget").
      finish({ f: typed.replace(/(["“”][^"“”]*["“”])|[^"“”]+/g, (m, q) => q || m.toUpperCase().replace(/\s+/g, '')), name: '' });
    };
    p.el.querySelectorAll('[data-col]').forEach((btn) => { btn.onclick = () => { if (Number(btn.dataset.col) !== col) finish({ col: Number(btn.dataset.col) }); }; });
    const cl = p.el.querySelector('[data-clear]');
    if (cl) cl.onclick = () => finish({ clear: true });
    const t = p.el.querySelector('[data-total]');
    if (t) t.onclick = () => finish({ total: !total });
  });
}
