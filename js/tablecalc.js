// Sums in tables. A cell that starts with "=" works something out from other
// cells, like a spreadsheet: columns are letters (A, B, C…), rows are numbers
// counted from the top (the header row is row 1). A letter on its own means
// "this row" (=A-B in every row gives each row's difference), A2 is one cell,
// A2:A6 a run of cells. SUM, AVERAGE, MIN, MAX and COUNT of a letter on its own
// take the cells above in that column (a total row). Numbers can be written
// as $5, S$1,200.50, €3, 10% and so on; the result keeps the money sign.
// Used by typed tables (rich.js), their PDF and Markdown (inkdraw.js, doc.js)
// and handwritten tables (inkcalc.js). No imports: anything can use it.

export const isFormula = (t) => /^\s*=/.test(String(t || ''));
export const colLetter = (i) => (i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + (i % 26)));
const colIndex = (s) => { s = s.toUpperCase(); return s.length === 1 ? s.charCodeAt(0) - 65 : (s.charCodeAt(0) - 64) * 26 + s.charCodeAt(1) - 65; };

// "$1,200.50" -> { v: 1200.5, cur: '$', dec: 2, comma: true }. `loose` reads
// handwriting too (O for 0, l for 1, stray spaces). Null when it isn't a number.
export function parseNum(text, { loose = false } = {}) {
  let t = String(text ?? '').trim();
  if (!t) return null;
  if (loose) t = t.replace(/\s+/g, '').replace(/(?<=[\d.,]|^[$€£¥₹]?)[Oo](?=[\d.,]|$)/g, '0').replace(/(?<=[\d.,]|^[$€£¥₹]?)[lI|](?=[\d.,]|$)/g, '1');
  const m = t.match(/^([-−+]?)\s*([A-Za-z]{0,3}[$€£¥₹₩]|[A-Z]{2,3}\s)?\s*([-−]?)\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*(%|[$€£¥₹]|[A-Z]{3})?$/);
  if (!m) return null;
  const [, s1, pre, s2, digits, post] = m;
  if (digits.includes(',') && !/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(digits)) return null;
  let v = Number(digits.replace(/,/g, ''));
  if (!Number.isFinite(v)) return null;
  const neg = /[-−]/.test(s1 + s2);
  if (neg) v = -v;
  const dec = (digits.split('.')[1] || '').length;
  const pct = post === '%';
  if (pct) v /= 100;
  const cur = (pre || '').trim() || (post && !pct ? post : '');
  return { v, cur, curAfter: !pre && !!cur, dec, comma: digits.includes(','), pct };
}

// Show a worked-out number in the same style as the numbers it came from.
export function formatNum(v, meta = {}) {
  if (!Number.isFinite(v)) return '?';
  let shown = meta.pct ? v * 100 : v;
  let d = Math.max(0, Math.min(6, meta.dec || 0));
  const r = (x, k) => Math.round(x * 10 ** k) / 10 ** k;
  if (Math.abs(shown - r(shown, d)) > 1e-9) d = Math.max(d, 2);
  if (meta.cur && d === 1) d = 2;
  if (meta.cur && d > 2 && Math.abs(shown - r(shown, 2)) < 1e-9) d = 2;
  shown = r(shown, d);
  if (Object.is(shown, -0) || Math.abs(shown) < 1e-12) shown = 0;
  const neg = shown < 0;
  let s = Math.abs(shown).toFixed(d);
  if (meta.comma || Math.abs(shown) >= 10000) {
    const [a, b] = s.split('.');
    s = a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b ? `.${b}` : '');
  }
  if (meta.pct) s += '%';
  if (meta.cur) s = meta.curAfter ? `${s} ${meta.cur}` : `${meta.cur}${s}`;
  return (neg ? '−' : '') + s;
}

// ---- Reading a formula --------------------------------------------------------

function tokens(src) {
  const out = [];
  const re = /\s*(?:(\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|\d+(?:\.\d+)?%?|\.\d+%?)|([A-Za-z]{1,2})(\d{1,3})?(?![A-Za-z(])|([A-Za-z]+)\s*\(|([-+*/^()×÷−,:;]))/y;
  let i = 0;
  src = src.replace(/^\s*=/, '');
  // Money signs in a formula (=$5+A) are just numbers.
  src = src.replace(/[$€£¥₹]/g, '');
  while (i < src.length) {
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) { if (/^\s*$/.test(src.slice(i))) break; throw new Error('bad'); }
    i = re.lastIndex;
    if (m[1]) out.push({ t: 'num', v: m[1] });
    else if (m[2]) out.push({ t: 'ref', col: colIndex(m[2]), row: m[3] ? Number(m[3]) - 1 : null });
    else if (m[4]) out.push({ t: 'fn', name: m[4].toUpperCase() });
    else out.push({ t: 'op', v: { '×': '*', '÷': '/', '−': '-', ';': ',' }[m[5]] || m[5] });
  }
  return out;
}

const FNS = {
  SUM: (xs) => xs.reduce((a, b) => a + b, 0),
  TOTAL: (xs) => xs.reduce((a, b) => a + b, 0),
  AVERAGE: (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN),
  AVG: (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN),
  MEAN: (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN),
  MIN: (xs) => (xs.length ? Math.min(...xs) : NaN),
  MAX: (xs) => (xs.length ? Math.max(...xs) : NaN),
  COUNT: (xs) => xs.length,
  ABS: (xs) => Math.abs(xs[0]),
  ROUND: (xs) => { const k = Math.max(0, Math.min(6, Math.round(xs[1] || 0))); return Math.round(xs[0] * 10 ** k) / 10 ** k; },
};
export const FUNCTIONS = Object.keys(FNS);

// ---- A whole table -----------------------------------------------------------

// `grid` is rows of cell texts; `body` is the first row that holds numbers (1
// with a header row, else 0). Returns rows of results: null for a cell that
// isn't a formula, else { text, v, error }.
export function evalGrid(grid, { body = 0, loose = false } = {}) {
  const memo = new Map();
  const busy = new Set();
  const cellText = (r, c) => (grid[r] && grid[r][c] != null ? String(grid[r][c]) : '');

  // A cell's value: { v, meta, blank } or { error }.
  function value(r, c) {
    const key = `${r},${c}`;
    if (memo.has(key)) return memo.get(key);
    const t = cellText(r, c);
    let res;
    if (isFormula(t)) {
      if (busy.has(key)) return { error: 'loop' };
      busy.add(key);
      res = run(t, r, c);
      busy.delete(key);
    } else if (!t.trim()) res = { blank: true, v: 0, meta: {} };
    else {
      const p = parseNum(t, { loose });
      res = p ? { v: p.v, meta: p } : { text: true };
    }
    memo.set(key, res);
    return res;
  }

  function run(src, row, col) {
    let toks;
    try { toks = tokens(src); } catch { return { error: 'bad' }; }
    if (!toks.length) return { error: 'bad' };
    let i = 0;
    const metas = [];
    let anyValue = false;
    let allBlank = true;
    const peek = () => toks[i];
    const take = () => toks[i++];
    const want = (v) => { const t = take(); if (!t || t.t !== 'op' || t.v !== v) throw new Error('bad'); };
    const one = (r, c) => {
      const x = value(r, c);
      if (x.error) throw new Error(x.error);
      if (x.text) throw new Error('text');
      if (!x.blank) { allBlank = false; anyValue = true; metas.push(x.meta); }
      return x.v;
    };
    // Cells for a function: a letter alone = the cells above in that column.
    const many = () => {
      const t = take();
      const nx = toks[i];
      const alone = !nx || (nx.t === 'op' && [':', ',', ')'].includes(nx.v));
      if (t?.t !== 'ref' || !alone) { i--; return [expr()]; }
      let cells = [];
      if (nx.v === ':') {
        take();
        const u = take();
        if (u?.t !== 'ref') throw new Error('bad');
        const r0 = t.row ?? body; const r1 = u.row ?? row - 1;
        for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) for (let c = Math.min(t.col, u.col); c <= Math.max(t.col, u.col); c++) cells.push([r, c]);
      } else if (t.row == null) {
        for (let r = body; r < row; r++) cells.push([r, t.col]);
      } else cells = [[t.row, t.col]];
      const xs = [];
      for (const [r, c] of cells) {
        if (r === row && c === col) continue;
        const x = value(r, c);
        if (x.error === 'loop') throw new Error('loop');
        if (x.blank || x.text || x.error) continue;
        xs.push(x.v);
        metas.push(x.meta);
        anyValue = true;
        allBlank = false;
      }
      return xs;
    };
    function atom() {
      const t = take();
      if (!t) throw new Error('bad');
      if (t.t === 'num') {
        const p = parseNum(t.v);
        if (!p) throw new Error('bad');
        allBlank = false;
        metas.push(p);
        return p.v;
      }
      if (t.t === 'ref') return one(t.row ?? row, t.col);
      if (t.t === 'fn') {
        const fn = FNS[t.name];
        if (!fn) throw new Error('fn');
        let xs = [];
        if (!(peek()?.t === 'op' && peek().v === ')')) {
          xs = xs.concat(many());
          while (peek()?.t === 'op' && peek().v === ',') { take(); xs = xs.concat(many()); }
        }
        want(')');
        if (t.name === 'COUNT') { allBlank = false; return xs.length; }
        if (t.name === 'ROUND') roundTo = Math.max(0, Math.min(6, Math.round(xs[1] || 0)));
        return fn(xs);
      }
      if (t.v === '(') { const v = expr(); want(')'); return v; }
      if (t.v === '-') return -factor();
      if (t.v === '+') return factor();
      throw new Error('bad');
    }
    function factor() {
      let v = atom();
      while (peek()?.t === 'op' && peek().v === '^') { take(); v **= factor(); }
      return v;
    }
    let product = false;
    let roundTo = null;
    function term() {
      let v = factor();
      while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) {
        const op = take().v;
        const w = factor();
        product = true;
        if (op === '*') v *= w;
        else { if (w === 0) throw new Error('zero'); v /= w; }
      }
      return v;
    }
    function expr() {
      let v = term();
      while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = take().v;
        const w = term();
        v = op === '+' ? v + w : v - w;
      }
      return v;
    }
    let v;
    try {
      v = expr();
      if (i < toks.length) throw new Error('bad');
    } catch (e) { return { error: e.message === 'loop' ? 'loop' : e.message === 'zero' ? 'zero' : e.message === 'text' ? 'text' : 'bad' }; }
    if (allBlank && !anyValue) return { blank: true, v: 0, meta: {} };
    // Style of the result: the money sign of the numbers it used, their
    // decimals, commas; a percentage only from percentages alone.
    const cur = metas.find((m) => m.cur);
    const meta = {
      cur: cur?.cur || '', curAfter: !!cur?.curAfter,
      dec: Math.max(0, ...metas.map((m) => m.dec || 0)),
      comma: metas.some((m) => m.comma),
      pct: !product && metas.length > 0 && metas.every((m) => m.pct),
    };
    // Money keeps the decimals the money had ($5 x 1.5 = $7.50, S$1,200 x 1.5 = S$1,800).
    if (meta.cur) meta.dec = Math.max(0, ...metas.filter((m) => m.cur).map((m) => m.dec || 0));
    if (roundTo != null) meta.dec = roundTo;
    return { v, meta };
  }

  return grid.map((row, r) => row.map((t, c) => {
    if (!isFormula(t)) return null;
    const x = value(r, c);
    if (x.error) return { error: x.error, text: '?' };
    if (x.blank) return { text: '', v: null };
    return { text: formatNum(x.v, x.meta), v: x.v };
  }));
}

export const ERRORS = {
  bad: 'This sum can’t be read. Use letters for columns, like =A-B',
  loop: 'This sum uses its own answer',
  zero: 'Divides by zero',
  text: 'A cell it uses has words, not a number',
  fn: 'Use SUM, AVERAGE, MIN, MAX or COUNT',
};

// Does a formula use letters on their own (the same row)? Those are the ones
// worth copying down a column.
export function sameRow(src) {
  let toks;
  try { toks = tokens(src); } catch { return false; }
  const stack = [];
  for (const t of toks) {
    if (t.t === 'fn') stack.push('fn');
    else if (t.t === 'op' && t.v === '(') stack.push('(');
    else if (t.t === 'op' && t.v === ')') stack.pop();
    else if (t.t === 'ref' && t.row == null && !stack.includes('fn')) return true;
  }
  return false;
}

// For a table saved in a note (the editor's JSON): results by row and cell
// number, for exports (PDF pages, Markdown) that show answers, not sums.
const jsonText = (n) => (n?.type === 'text' ? n.text || '' : (n?.content || []).map(jsonText).join(''));
export function jsonTableResults(t) {
  const grid = [];
  const at = [];
  let header = false;
  (t?.content || []).forEach((row, r) => {
    const line = [];
    const idx = [];
    (row.content || []).forEach((cell, i) => {
      if (!r && !i) header = cell.type === 'tableHeader';
      idx[i] = line.length;
      line.push(jsonText(cell));
      for (let k = 1; k < (cell.attrs?.colspan || 1); k++) line.push('');
    });
    grid.push(line);
    at.push(idx);
  });
  const res = grid.some((l) => l.some(isFormula)) ? evalGrid(grid, { body: header ? 1 : 0 }) : null;
  return (r, i) => (res ? res[r]?.[at[r]?.[i]] || null : null);
}
