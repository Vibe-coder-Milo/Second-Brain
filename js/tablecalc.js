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
// `dec` (0 to 6) fixes the decimals; otherwise they follow the numbers used.
export function formatNum(v, meta = {}, { dec: fixed = null } = {}) {
  if (!Number.isFinite(v)) return '?';
  let shown = meta.pct ? v * 100 : v;
  const r = (x, k) => Math.round(x * 10 ** k) / 10 ** k;
  let d;
  if (fixed != null) d = fixed;
  else if (meta.pct) { d = 0; while (d < 2 && Math.abs(shown - r(shown, d)) > 1e-9) d++; }
  else {
    d = Math.max(0, Math.min(6, meta.dec || 0));
    if (Math.abs(shown - r(shown, d)) > 1e-9) d = Math.max(d, 2);
    if (meta.cur && d === 1) d = 2;
    if (meta.cur && d > 2 && Math.abs(shown - r(shown, 2)) < 1e-9) d = 2;
  }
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

// "Show as" for a column of answers: 'kind:dec', kind '' (as it comes),
// 'num', 'money' or 'pct'; dec '' (as it comes) or 0 to 2. Older notes have none.
export const FORMATS = [['', 'As it comes'], ['num', 'Number'], ['money', 'Money'], ['pct', 'Percentage']];
export function readFmt(f) {
  const [kind = '', dec = ''] = String(f || '').split(':');
  return { kind: ['num', 'money', 'pct'].includes(kind) ? kind : '', dec: /^[0-6]$/.test(dec) ? Number(dec) : null };
}
export function showAs(v, meta, f) {
  const { kind, dec } = readFmt(f);
  const m = { ...meta };
  if (kind === 'pct') { m.pct = true; m.cur = ''; }
  if (kind === 'num') { m.pct = false; m.cur = ''; }
  if (kind === 'money') { m.pct = false; m.cur = meta.cur || '$'; if (dec == null && !Number.isInteger(Math.round(v * 1e6) / 1e6)) return formatNum(v, m, { dec: 2 }); }
  return formatNum(v, m, { dec });
}

// ---- Reading a formula --------------------------------------------------------

// Quotes: straight or curly (the iPad's keyboard makes them curly).
function tokens(src) {
  const out = [];
  const re = /\s*(?:(\d{1,3}(?:,\d{3})+(?:\.\d+)?%?|\d+(?:\.\d+)?%?|\.\d+%?)|["“”]([^"“”]*)["“”]|([A-Za-z]{1,2})(\d{1,3})?(?![A-Za-z(])|([A-Za-z][A-Za-z0-9.]*)\s*\(|(<=|>=|<>|≠|≤|≥|[-+*/^()×÷−,:;<>=&]))/y;
  let i = 0;
  src = src.replace(/^\s*=/, '');
  // Money signs in a formula (=$5+A) are just numbers (not inside quotes).
  src = src.replace(/["“”][^"“”]*["“”]|[$€£¥₹]/g, (m) => (m.length > 1 ? m : ''));
  while (i < src.length) {
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) { if (/^\s*$/.test(src.slice(i))) break; throw new Error('bad'); }
    i = re.lastIndex;
    if (m[1]) out.push({ t: 'num', v: m[1] });
    else if (m[2] != null) out.push({ t: 'str', v: m[2] });
    else if (m[3]) out.push({ t: 'ref', col: colIndex(m[3]), row: m[4] ? Number(m[4]) - 1 : null });
    else if (m[5]) out.push({ t: 'fn', name: m[5].toUpperCase() });
    else out.push({ t: 'op', v: { '×': '*', '÷': '/', '−': '-', ';': ',', '≠': '<>', '≤': '<=', '≥': '>=' }[m[6]] || m[6] });
  }
  return out;
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
// Functions over many cells: a letter alone means the cells above in that column.
const AGG = {
  SUM: (xs) => xs.reduce((a, b) => a + b, 0),
  TOTAL: (xs) => xs.reduce((a, b) => a + b, 0),
  AVERAGE: mean, AVG: mean, MEAN: mean,
  MIN: (xs) => (xs.length ? Math.min(...xs) : NaN),
  MAX: (xs) => (xs.length ? Math.max(...xs) : NaN),
  MEDIAN: (xs) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); const h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; },
  PRODUCT: (xs) => xs.reduce((a, b) => a * b, 1),
  COUNT: (xs) => xs.length,
};
// ... with a condition: SUMIF(A, "Food", C), COUNTIF(D, ">100"), AVERAGEIF.
const IFS = ['SUMIF', 'COUNTIF', 'AVERAGEIF'];
// Functions of single values: a letter alone means this row.
const ONE = {
  ROUND: (x, k = 0) => { k = Math.round(k); return Math.round(x * 10 ** k) / 10 ** k; },
  ROUNDUP: (x, k = 0) => { k = Math.round(k); const f = 10 ** k; return Math.sign(x) * Math.ceil(Math.abs(x) * f - 1e-9) / f; },
  ROUNDDOWN: (x, k = 0) => { k = Math.round(k); const f = 10 ** k; return Math.sign(x) * Math.floor(Math.abs(x) * f + 1e-9) / f; },
  ABS: (x) => Math.abs(x),
  MOD: (a, b) => { if (!b) throw new Error('zero'); return a - b * Math.floor(a / b); },
  POWER: (a, b) => a ** b,
  SQRT: (x) => Math.sqrt(x),
};
export const FUNCTIONS = [...Object.keys(AGG), 'COUNTA', ...IFS, ...Object.keys(ONE), 'IF', 'AND', 'OR', 'NOT'];

// Excel-style conditions: "Food", ">100", "<>Paid", "Gro*"; any case.
function criterion(c) {
  if (typeof c === 'number') return (x) => (typeof x === 'number' ? Math.abs(x - c) < 1e-9 : false);
  const m = String(c).match(/^(<=|>=|<>|<|>|=)?(.*)$/);
  const op = m[1] || '=';
  const rhs = m[2].trim();
  const n = parseNum(rhs);
  if (n && op !== '=' && op !== '<>') {
    return (x) => typeof x === 'number' && ({ '<': x < n.v, '>': x > n.v, '<=': x <= n.v, '>=': x >= n.v })[op];
  }
  const re = new RegExp(`^${rhs.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`, 'i');
  const eq = (x) => (n && typeof x === 'number' ? Math.abs(x - n.v) < 1e-9 : re.test(String(x ?? '')));
  return op === '<>' ? (x) => !eq(x) : eq;
}

// ---- A whole table -----------------------------------------------------------

// `grid` is rows of cell texts; `body` is the first row that holds numbers (1
// with a header row, else 0); `fmts` (optional) rows of "Show as" values.
// Returns rows of results: null for a cell that isn't a formula, else
// { text, v, error }.
export function evalGrid(grid, { body = 0, loose = false, fmts = null } = {}) {
  const memo = new Map();
  const busy = new Set();
  const cellText = (r, c) => (grid[r] && grid[r][c] != null ? String(grid[r][c]) : '');

  // A cell's value: { v, meta } (number), { s } (words), { blank }, or { error }.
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
    } else if (!t.trim()) res = { blank: true };
    else {
      const p = parseNum(t, { loose });
      res = p ? { v: p.v, meta: p } : { s: t.trim() };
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
    let used = false; // a cell with something in it, or a number written in the sum
    let dry = 0; // inside the branch IF doesn't take: no errors from there
    let product = false;
    let roundTo = null;
    const peek = () => toks[i];
    const take = () => toks[i++];
    const isOp = (v) => peek()?.t === 'op' && peek().v === v;
    const want = (v) => { const t = take(); if (!t || t.t !== 'op' || t.v !== v) throw new Error('bad'); };
    const fail = (e) => { if (!dry) throw new Error(e); return 0; };
    const num = (x) => (typeof x === 'number' ? x : typeof x === 'boolean' ? +x : fail('text'));
    const one = (r, c) => {
      const x = value(r, c);
      if (x.error) return fail(x.error);
      if (x.blank) return 0;
      used = true;
      if (x.s != null) return x.s;
      if (!dry) metas.push(x.meta);
      return x.v;
    };
    // The cells a function's argument names: A2:A6, A2, or a letter alone
    // (the cells above in that column). Null if it isn't a range.
    const cellsOf = () => {
      const t = peek();
      const nx = toks[i + 1];
      if (t?.t !== 'ref' || (nx && !(nx.t === 'op' && [':', ',', ')'].includes(nx.v)))) return null;
      take();
      const cells = [];
      if (isOp(':')) {
        take();
        const u = take();
        if (u?.t !== 'ref') throw new Error('bad');
        const r0 = t.row ?? body; const r1 = u.row ?? row - 1;
        for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) for (let c = Math.min(t.col, u.col); c <= Math.max(t.col, u.col); c++) cells.push([r, c]);
      } else if (t.row == null) for (let r = body; r < row; r++) cells.push([r, t.col]);
      else cells.push([t.row, t.col]);
      return cells.filter(([r, c]) => !(r === row && c === col));
    };
    // `quiet`: don't take their style yet (SUMIF takes only the ones it adds).
    const cellVals = (cells, quiet = false) => cells.map(([r, c]) => {
      const x = value(r, c);
      if (x.error === 'loop') throw new Error('loop');
      if (x.error || x.blank) return null;
      used = true;
      if (x.s != null) return x.s;
      if (!dry && !quiet) metas.push(x.meta);
      return x.v;
    });
    const styleOf = ([r, c]) => { const x = value(r, c); if (!dry && x.meta) metas.push(x.meta); };
    const args = (each) => {
      const out = [];
      if (isOp(')')) { take(); return out; }
      for (;;) {
        out.push(each(out.length));
        if (isOp(',')) { take(); continue; }
        want(')');
        return out;
      }
    };
    function call(name) {
      if (AGG[name] || name === 'COUNTA') {
        const parts = args(() => { const cells = cellsOf(); return cells ? cellVals(cells) : [compare()]; });
        const all = parts.flat();
        if (name === 'COUNTA') return all.filter((x) => x != null && x !== '').length;
        const xs = all.filter((x) => typeof x === 'number');
        if (name === 'COUNT') return xs.length;
        if (!xs.length && name !== 'SUM' && name !== 'TOTAL' && name !== 'PRODUCT') return fail('none');
        return AGG[name](xs);
      }
      if (IFS.includes(name)) {
        const parts = args((k) => {
          if (k === 1) return compare();
          const cells = cellsOf();
          if (!cells) throw new Error('bad');
          return cells;
        });
        if (parts.length < 2) throw new Error('bad');
        const test = criterion(parts[1]);
        const range = cellVals(parts[0], true);
        const sumCells = parts[2] || parts[0];
        const over = parts[2] ? cellVals(parts[2], true) : range;
        const xs = [];
        range.forEach((x, k) => { if (x != null && test(x) && typeof over[k] === 'number') { xs.push(over[k]); if (name !== 'COUNTIF') styleOf(sumCells[k]); } });
        if (name === 'COUNTIF') return range.filter((x) => x != null && test(x)).length;
        if (name === 'AVERAGEIF') return xs.length ? mean(xs) : fail('none');
        return xs.reduce((a, b) => a + b, 0);
      }
      if (name === 'IF') {
        const cond = compare();
        want(',');
        const yes = !!(typeof cond === 'string' ? cond : num(cond));
        const pick = (on) => { if (!on) dry++; const v = compare(); if (!on) dry--; return v; };
        const a = pick(yes);
        let b = '';
        if (isOp(',')) { take(); b = pick(!yes); }
        want(')');
        return yes ? a : b;
      }
      if (name === 'AND' || name === 'OR') {
        const xs = args(() => compare()).map((x) => !!(typeof x === 'string' ? x : num(x)));
        return name === 'AND' ? xs.every(Boolean) : xs.some(Boolean);
      }
      if (name === 'NOT') { const [x] = args(() => compare()); return !(typeof x === 'string' ? x : num(x)); }
      const fn = ONE[name];
      if (!fn) throw new Error('fn');
      const xs = args(() => num(compare()));
      if (!xs.length) throw new Error('bad');
      if (name === 'ROUND' || name === 'ROUNDUP' || name === 'ROUNDDOWN') roundTo = Math.max(0, Math.min(6, Math.round(xs[1] || 0)));
      if (name === 'MOD' && !xs[1]) return fail('zero');
      return fn(...xs);
    }
    function atom() {
      const t = take();
      if (!t) throw new Error('bad');
      if (t.t === 'num') {
        const p = parseNum(t.v);
        if (!p) throw new Error('bad');
        used = true;
        if (!dry) metas.push(p);
        return p.v;
      }
      if (t.t === 'str') return t.v;
      if (t.t === 'ref') return one(t.row ?? row, t.col);
      if (t.t === 'fn') return call(t.name);
      if (t.v === '(') { const v = compare(); want(')'); return v; }
      if (t.v === '-') return -num(factor());
      if (t.v === '+') return num(factor());
      throw new Error('bad');
    }
    function factor() {
      let v = atom();
      while (isOp('^')) { take(); v = num(v) ** num(factor()); }
      return v;
    }
    function term() {
      let v = factor();
      while (isOp('*') || isOp('/')) {
        const op = take().v;
        const w = num(factor());
        v = num(v);
        product = true;
        if (op === '*') v *= w;
        else { if (w === 0) return fail('zero'); v /= w; }
      }
      return v;
    }
    function expr() {
      let v = term();
      while (isOp('+') || isOp('-') || isOp('&')) {
        const op = take().v;
        const w = term();
        if (op === '&') v = `${v}${w}`;
        else v = op === '+' ? num(v) + num(w) : num(v) - num(w);
      }
      return v;
    }
    function compare() {
      const l = expr();
      const op = peek()?.t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(peek().v) ? take().v : null;
      if (!op) return l;
      const r = expr();
      const both = typeof l === 'number' && typeof r === 'number';
      const a = both ? l : String(l).toLowerCase();
      const b = both ? r : String(r).toLowerCase();
      return { '=': both ? Math.abs(a - b) < 1e-9 : a === b, '<>': both ? Math.abs(a - b) >= 1e-9 : a !== b, '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[op];
    }
    let v;
    try {
      v = compare();
      if (i < toks.length) throw new Error('bad');
    } catch (e) { return { error: ERRORS[e.message] ? e.message : 'bad' }; }
    if (typeof v === 'boolean') return { s: v ? 'Yes' : 'No' };
    if (typeof v === 'string') return v ? { s: v } : { blank: true };
    if (!used) return { blank: true };
    if (!Number.isFinite(v)) return { error: 'bad' };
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

  return grid.map((line, r) => line.map((t, c) => {
    if (!isFormula(t)) return null;
    const x = value(r, c);
    if (x.error) return { error: x.error, text: '?' };
    if (x.blank) return { text: '', v: null };
    if (x.s != null) return { text: x.s, v: null };
    return { text: showAs(x.v, x.meta, fmts?.[r]?.[c]), v: x.v };
  }));
}

export const ERRORS = {
  bad: 'This sum can’t be read. Use letters for columns, like =A-B',
  loop: 'This sum uses its own answer',
  zero: 'Divides by zero',
  text: 'A cell it uses has words, not a number',
  fn: 'That isn’t a sum this app knows. See Work it out for the list',
  none: 'There are no numbers to work this out from',
};

// Does a formula use letters on their own for the same row (outside SUM and
// the like)? Those are the ones worth copying down a column.
export function sameRow(src) {
  let toks;
  try { toks = tokens(src); } catch { return false; }
  const stack = [];
  for (const t of toks) {
    if (t.t === 'fn') stack.push(AGG[t.name] || IFS.includes(t.name) || t.name === 'COUNTA' ? 'agg' : 'one');
    else if (t.t === 'op' && t.v === '(') stack.push('(');
    else if (t.t === 'op' && t.v === ')') stack.pop();
    else if (t.t === 'ref' && t.row == null && !stack.includes('agg')) return true;
  }
  return false;
}

// For a table saved in a note (the editor's JSON): results by row and cell
// number, for exports (PDF pages, Markdown) that show answers, not sums.
const jsonText = (n) => (n?.type === 'text' ? n.text || '' : (n?.content || []).map(jsonText).join(''));
export function jsonTableResults(t) {
  const grid = [];
  const at = [];
  const fmts = [];
  let header = false;
  (t?.content || []).forEach((row, r) => {
    const line = [];
    const idx = [];
    const fl = [];
    (row.content || []).forEach((cell, i) => {
      if (!r && !i) header = cell.type === 'tableHeader';
      idx[i] = line.length;
      fl[line.length] = cell.attrs?.fmt || '';
      line.push(jsonText(cell));
      for (let k = 1; k < (cell.attrs?.colspan || 1); k++) line.push('');
    });
    grid.push(line);
    fmts.push(fl);
    at.push(idx);
  });
  const res = grid.some((l) => l.some(isFormula)) ? evalGrid(grid, { body: header ? 1 : 0, fmts }) : null;
  return (r, i) => (res ? res[r]?.[at[r]?.[i]] || null : null);
}

// A drawn table's columns (handwritten pages, whiteboards) as [left, width]
// in its own units. `o.cw` holds each column's share of the width; without it
// the columns are even.
export function tableCols(o) {
  const n = Math.max(1, o.cols | 0);
  let f = Array.isArray(o.cw) && o.cw.length === n ? o.cw.map((x) => Math.max(0, Number(x) || 0)) : null;
  const sum = f ? f.reduce((a, b) => a + b, 0) : 0;
  f = f && sum > 0 ? f.map((x) => x / sum) : Array(n).fill(1 / n);
  let x = 0;
  return f.map((fr) => { const c = [x, fr * o.w]; x += fr * o.w; return c; });
}
// The column under x (in the table's own units).
export function colAt(o, x) {
  const cs = tableCols(o);
  for (let i = 0; i < cs.length; i++) if (x < cs[i][0] + cs[i][1]) return i;
  return cs.length - 1;
}
// New widths in the table's units -> { w, cw } (cw left out when even).
export function withWidths(widths) {
  const w = widths.reduce((a, b) => a + b, 0);
  const even = widths.every((x) => Math.abs(x - widths[0]) < 0.5);
  return { w, cw: even ? null : widths.map((x) => Math.round((x / w) * 10000) / 10000) };
}

// A row moved up or down a place (rows a and b, counted from 1 with the
// header as row 1, swap): single cells named in a sum follow it, like a
// spreadsheet (=B3 becomes =B4). Runs (B2:B6) stay as they are, and words in
// quotes are left alone.
export function swapRowRefs(src, a, b) {
  if (!isFormula(src)) return src;
  return String(src).split(/("[^"]*"|“[^”]*”)/).map((part, i) => {
    if (i % 2) return part;
    return part.replace(/(^|[^A-Za-z0-9:])([A-Za-z]{1,2})(\d{1,3})(?![\d:(A-Za-z])/g, (m, pre, col, row, at, whole) => {
      if (whole[at + m.length] === ':' || pre === ':') return m;
      const r = Number(row);
      return `${pre}${col}${r === a ? b : r === b ? a : r}`;
    });
  }).join('');
}
