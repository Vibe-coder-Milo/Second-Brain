// Sums in handwritten tables. A table on a handwritten page can work out a
// column (`o.calc`: column number -> a sum like "=A-B", letters are columns,
// a letter alone means the same row) and a total row (`o.total`: the last
// row adds up each column with numbers) and show its answers a chosen way
// (`o.fmt`: column number -> "Show as", tablecalc.readFmt). The numbers written in each cell are
// read on this device (handwriting.js), the sums are done by tablecalc.js,
// and the answers are kept on the table (`o.vals`: "row,col" -> text) so the
// page, its pictures, exports and other devices show them without reading
// again. ink.js calls `workOut` a moment after the writing changes.

import { evalGrid, colLetter } from './tablecalc.js';
import { strokeBox } from './editor/inkdraw.js';

export const hasCalc = (o) => o?.type === 'table' && (!!o.total || Object.keys(o.calc || {}).length > 0);

// Reading one cell's writing; tests swap this for a stand-in.
export const reader = {
  async read(strokes) {
    const H = await import('./handwriting.js');
    if (!H.handOn()) return '';
    return (await H.readStrokes(strokes)).text.replace(/\n/g, ' ').trim();
  },
};

// What was read, by the strokes that were read (they never change: an edit
// makes new strokes), so unchanged cells aren't read again.
const seen = new Map();
const keyOf = (strokes) => strokes.map((s) => s.id).sort().join(' ');

// The writing in each cell: strokes whose middle is inside it (tables are
// straight on the page: turned ones aren't worked out).
export function cellStrokes(o, strokes) {
  const out = new Map();
  const rh = o.h / o.rows;
  const cw = o.w / o.cols;
  for (const s of strokes) {
    if (s.t === 'hl' || s.shape || (s.pts?.length || 0) < 3) continue;
    const b = strokeBox(s);
    const cx = b.x + b.w / 2 - o.x;
    const cy = b.y + b.h / 2 - o.y;
    if (cx <= 0 || cy <= 0 || cx >= o.w || cy >= o.h) continue;
    const k = `${Math.floor(cy / rh)},${Math.floor(cx / cw)}`;
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(s);
  }
  return out;
}

// The sum for each cell of the table, as written into the grid for tablecalc.
export function sumsGrid(o, texts) {
  const body = o.header ? 1 : 0;
  const last = o.rows - 1;
  const grid = [];
  for (let r = 0; r < o.rows; r++) {
    const line = [];
    for (let c = 0; c < o.cols; c++) {
      if (r < body) line.push('');
      else if (o.total && r === last && r > body) line.push(`=SUM(${colLetter(c)})`);
      else if (o.calc?.[c]) line.push(o.calc[c]);
      else line.push(texts.get(`${r},${c}`) || '');
    }
    grid.push(line);
  }
  return grid;
}

// Work out a table: read what's written where it's needed, then the sums.
// Returns the answers ("row,col" -> text), or null if the reading stopped.
export async function workOut(o, strokes) {
  if (!hasCalc(o) || o.rot) return {};
  const cells = cellStrokes(o, strokes);
  const texts = new Map();
  const body = o.header ? 1 : 0;
  for (const [k, list] of cells) {
    const [r, c] = k.split(',').map(Number);
    if (r < body || o.calc?.[c] || (o.total && r === o.rows - 1 && r > body)) continue;
    const key = keyOf(list);
    if (!seen.has(key)) {
      let t;
      try { t = await reader.read(list); } catch { return null; }
      seen.set(key, t);
      if (seen.size > 4000) seen.delete(seen.keys().next().value);
    }
    texts.set(k, seen.get(key));
  }
  const grid = sumsGrid(o, texts);
  const fmts = grid.map((line, r) => line.map((_, c) => (r >= body ? o.fmt?.[c] || '' : '')));
  const res = evalGrid(grid, { body, loose: true, fmts });
  const vals = {};
  res.forEach((line, r) => line.forEach((x, c) => {
    // (A total of a column of words comes out empty.)
    if (x?.text) vals[`${r},${c}`] = x.text;
  }));
  return vals;
}
