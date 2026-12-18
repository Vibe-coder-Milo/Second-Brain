"""Version 30.6: tables you can grow and that work out sums, and adding pages
from the browser.
1. Typed notes: Insert > Table asks for the size (tap a square: 4 columns x 3
   rows). Under a table you're in: Row, Column, Work it out, More; columns
   show their letters.
2. A cell that starts with "=" shows its answer ($5 and $3 with =B-C show
   $2); the sum shows while the cursor is in that cell. Typed in the first
   row, it is copied down the empty cells below (Undo takes it back); a new
   row gets the row above's sums. Work it out fills a column (A - B ...) and
   adds a total row (=SUM). Markdown and PDF show the answers.
3. Handwritten tables: + Row and + Column in the selection bar; Work it out
   reads the numbers written in each cell and shows the answer in the sum
   column (the reading is stubbed here: the test can't write digits).
4. From the browser: #/capture?url=&title=&text= opens Capture filled in
   (nothing is saved until Save); a shared page (?url= on the app's address,
   from the share sheet on Android/computers) lands there too; Settings has
   the "Add to Second Brain" bookmark; Capture can paste a copied link.
Run: python3 t7a.py [phone|ipad]"""
import sys, re, os
from dbg import *

TYPE_DELAY = 15

def steps(page):
    J = lambda js, arg=None: page.evaluate(js, arg)
    wide = page.viewport_size['width'] >= 900
    J("import('./js/vault.js').then(V => V.updateDevice({ organise: false }))")
    nid = J(r"""(async () => {
      const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const R = await import('./js/editor/rich.js');
      const doc = R.mdToDoc('Spending this week.');
      return (await V.saveNote(M.newNote({ title: 'Budget', titleAuto: false, doc, body: R.markdownOf(doc), inbox: false, region: 'career' }))).id; })()""")

    # 1. Insert a 4 x 3 table with the size picker.
    page.goto(BASE + '#/note/' + nid); page.wait_for_selector('#n-rich .ProseMirror')
    page.locator('#n-rich .ProseMirror p').first.click(); page.wait_for_timeout(400)
    page.keyboard.press('End'); page.keyboard.press('Enter')
    page.locator('[data-act=insert]').first.click(); page.wait_for_timeout(300)
    page.locator('.popover [data-ins=table]').click(); page.wait_for_timeout(300)
    assert page.locator('.ts-grid .ts-c').count() == 64
    page.locator('.ts-c[data-r="3"][data-c="4"]').click(); page.wait_for_timeout(300)
    shape = J("[...document.querySelectorAll('#n-rich table tr')].map(r => r.children.length)")
    assert shape == [4, 4, 4], shape
    # The bar under the table and the column letters.
    assert page.locator('#n-rich .tt-bar [data-tt]').count() == 4
    letters = J("[...document.querySelectorAll('#n-rich .tt-col')].map(c => c.dataset.col)")
    assert letters == ['A', 'B', 'C', 'D'], letters

    # 2. Fill in: header, then a row with a sum.
    for i, w in enumerate(['Item', 'Price', 'Cost', 'Left']):
        page.keyboard.type(w, delay=TYPE_DELAY); page.keyboard.press('Tab')
    for w in ['Apples', '$5', '$3', '=B-C']:
        page.keyboard.type(w, delay=TYPE_DELAY); page.keyboard.press('Tab')
    page.wait_for_timeout(300)
    # Leaving the sum's cell copied it down to the empty cell below (with Undo).
    rows = J("[...document.querySelectorAll('#n-rich table tr')].map(r => [...r.children].map(c => c.innerText.trim()))")
    print('rows', rows)
    assert rows[1][3].startswith('$2'), rows
    toast = J("document.getElementById('toast').textContent")
    assert 'every row' in toast, toast
    assert J("!!document.querySelector('#toast .toast-act')")
    # Row 3 (cursor is in it now): the sum shows while you're in it.
    for w in ['Pears', '$10.50', '$4']:
        page.keyboard.type(w, delay=TYPE_DELAY); page.keyboard.press('Tab')
    page.wait_for_timeout(200)
    here = J("document.querySelector('#n-rich .tc-editing')?.textContent || ''")
    assert '=B-C' in here and '$6.50' in here, here
    # Tab in the last cell makes a new row, which gets the sum too.
    page.keyboard.press('Tab'); page.wait_for_timeout(300)
    shape = J("[...document.querySelectorAll('#n-rich table tr')].map(r => r.children.length)")
    assert shape == [4, 4, 4, 4], shape
    n = J("(async () => (await import('./js/vault.js')).state.notes.get(%r))()" % nid)
    page.wait_for_timeout(900)
    doc = J("(async () => JSON.stringify((await import('./js/vault.js')).state.notes.get(%r).doc))()" % nid)
    assert doc.count('=B-C') == 3, doc

    # The Row and Column buttons.
    page.locator('#n-rich .tt-bar [data-tt=col]').click(); page.wait_for_timeout(300)
    page.locator('#n-rich .tt-bar [data-tt=row]').click(); page.wait_for_timeout(300)
    shape = J("[...document.querySelectorAll('#n-rich table tr')].map(r => r.children.length)")
    assert shape == [5] * 5, shape
    # Work it out on column E (the new one): B x C, header filled in.
    page.locator('#n-rich table tr:nth-child(2) td:nth-child(5) p').click(); page.wait_for_timeout(200)
    page.locator('#n-rich .tt-bar [data-tt=sum]').click(); page.wait_for_timeout(300)
    page.locator('.popover .calc-quick [data-f="=B*C"]').click(); page.wait_for_timeout(300)
    # ... and a total row.
    page.locator('#n-rich .tt-bar [data-tt=sum]').click(); page.wait_for_timeout(300)
    page.locator('.popover [data-total]').click(); page.wait_for_timeout(300)
    page.locator('#n-rich .ProseMirror > p').first.click(); page.wait_for_timeout(500)
    rows = J("[...document.querySelectorAll('#n-rich table tr')].map(r => [...r.children].map(c => c.innerText.trim()))")
    print('rows', rows)
    assert rows[0] == ['Item', 'Price', 'Cost', 'Left', 'Amount'], rows[0]
    assert rows[1] == ['Apples', '$5', '$3', '$2', '$15'], rows[1]
    assert rows[2] == ['Pears', '$10.50', '$4', '$6.50', '$42.00'], rows[2]
    assert rows[-1] == ['Total', '$15.50', '$7', '$8.50', '$57.00'], rows[-1]
    assert page.locator('#n-rich .tt-bar').count() == 0, 'the bar goes when the cursor leaves the table'
    # Markdown (search, exports, Ask Claude) has the answers.
    page.wait_for_timeout(900)
    body = J("(async () => (await import('./js/vault.js')).state.notes.get(%r).body)()" % nid)
    assert '| Apples | $5 | $3 | $2 | $15 |' in body, body
    # Reading (Done): answers, no bar.
    page.locator('#n-edit').click(); page.wait_for_timeout(400)
    assert J("[...document.querySelectorAll('#n-rich .tc-val')].map(x => x.textContent).includes('$57.00')")
    assert page.locator('#n-rich .tt-bar').count() == 0
    print('typed tables OK')

    # 3. Handwritten tables: + Row / + Column, and sums from written numbers.
    # The reading is stood in for: each stroke's id ends in what it "says".
    ink = J(r"""(async () => {
      const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const C = await import('./js/inkcalc.js');
      C.reader.read = async (strokes) => strokes.map(s => s.id.split('_')[1]).join('');
      const pen = (id, x, y) => ({ id, at: Date.now(), t: 'pen', pen: 'ballpoint', c: '#1B2A38', s: 3, sp: 1, pts: Array.from({ length: 12 }, (_, i) => [x + i * 3, y + 6 * Math.sin(i), 0.5]).flat() });
      const pg = M.newPage({});
      const n = await V.saveNote(M.newNote({ kind: 'ink', title: 'Costs', titleAuto: false, inbox: false, region: 'ideas', pages: [pg] }));
      // 3 columns x 3 rows at (100, 200), 600 x 216: rows 72 high, columns 200 wide.
      const table = { id: 'o_tab', type: 'table', rows: 3, cols: 3, header: true, c: '#4A6E8C', x: 100, y: 200, w: 600, h: 216, rot: 0, t: Date.now(), at: Date.now() };
      const strokes = [pen('k1_$5', 130, 300), pen('k2_$3', 330, 300), pen('k3_$10', 130, 372), pen('k4_$4', 330, 372)];
      await V.savePage(pg.id, { v: 1, strokes, objects: [table], tomb: [], at: 0 });
      return { id: n.id, page: pg.id }; })()""")
    tab = lambda: J("import('./js/vault.js').then(async V => { V.forgetPageCache?.(); const d = await V.loadPage(%r); const o = d.objects.find(o => o.id === 'o_tab'); return { rows: o.rows, cols: o.cols, calc: o.calc || null, total: !!o.total, vals: o.vals || null }; })" % ink['page'])
    page.goto(BASE + '#/note/' + ink['id']); page.wait_for_selector('.ink-page canvas.ink-main'); page.wait_for_timeout(800)
    page.locator('#iv-tools [data-tool=move]').click(); page.wait_for_timeout(150)
    r = J("(() => { const r = document.querySelector('.ink-page').getBoundingClientRect(); return [r.left, r.top, r.width]; })()")
    s = r[2] / 1000
    page.mouse.click(r[0] + 690 * s, r[1] + 210 * s); page.wait_for_timeout(400)
    assert page.locator('.sel-bar [data-sel="row+"]').count() == 1, 'table selected, with Add row'
    page.locator('.sel-bar [data-sel="col+"]').click(); page.wait_for_timeout(300)
    page.locator('.sel-bar [data-sel="row+"]').click(); page.wait_for_timeout(1000)
    t = tab(); print('after + column, + row:', t)
    assert t['rows'] == 4 and t['cols'] == 4, t
    # Work it out: column D (the last), choose C, then A - B.
    page.locator('.sel-bar [data-sel=sum]').click(); page.wait_for_timeout(300)
    assert J("document.querySelector('.popover .pop-head').textContent").endswith('D')
    page.locator('.popover .calc-col[data-col="2"]').click(); page.wait_for_timeout(300)
    assert J("document.querySelector('.popover .pop-head').textContent").endswith('C')
    page.locator('.popover .calc-quick [data-f="=A-B"]').click(); page.wait_for_timeout(2200)
    t = tab(); print('sum:', t)
    assert t['calc'] == {'2': '=A-B'}, t
    assert t['vals'] == {'1,2': '$2', '2,2': '$6'}, t
    # A total row: a row is added and adds up each column with numbers.
    page.mouse.click(r[0] + 50 * s, r[1] + 900 * s); page.wait_for_timeout(200)
    page.mouse.click(r[0] + 790 * s, r[1] + 210 * s); page.wait_for_timeout(400)
    page.locator('.sel-bar [data-sel=sum]').click(); page.wait_for_timeout(300)
    page.locator('.popover [data-total]').click(); page.wait_for_timeout(2200)
    t = tab(); print('total:', t)
    assert t['total'] and t['rows'] == 5, t
    assert t['vals'].get('4,0') == '$15' and t['vals'].get('4,1') == '$7' and t['vals'].get('4,2') == '$8', t
    # Writing another number changes the answers (new reading, after a pause).
    J(r"""(async () => { const V = await import('./js/vault.js');
      const pen = (id, x, y) => ({ id, at: Date.now(), t: 'pen', pen: 'ballpoint', c: '#1B2A38', s: 3, sp: 1, pts: Array.from({ length: 12 }, (_, i) => [x + i * 3, y + 6 * Math.sin(i), 0.5]).flat() });
      const d = await V.loadPage(%r);
      await V.savePage(%r, { ...d, strokes: [...d.strokes, pen('k5_$1', 130, 444)], at: Date.now() }); })()""" % (ink['page'], ink['page']))
    page.goto(BASE + '#/today'); page.wait_for_timeout(400)
    page.goto(BASE + '#/note/' + ink['id']); page.wait_for_selector('.ink-page canvas.ink-main'); page.wait_for_timeout(2500)
    t = tab(); print('after more writing:', t)
    assert t['vals'].get('3,2') == '$1' and t['vals'].get('4,0') == '$16', t
    if os.environ.get('SHOT'): page.screenshot(path=os.environ['SHOT'])
    print('handwritten tables OK')

    # 4. From the browser.
    before = J("(async () => (await import('./js/vault.js')).state.notes.size)()")
    page.goto(BASE + '#/capture?url=' + 'https%3A%2F%2Fexample.org%2Farticle' + '&title=A%20good%20read&text=Words%20I%20picked')
    page.wait_for_selector('#cap-url'); page.wait_for_timeout(300)
    assert J("location.hash") == '#/today', 'the address is tidied'
    assert J("document.getElementById('cap-url').value") == 'https://example.org/article'
    assert J("document.getElementById('cap-title').textContent") == 'A good read'
    assert J("document.getElementById('cap-text').value") == 'Words I picked'
    assert J("(async () => (await import('./js/vault.js')).state.notes.size)()") == before, 'nothing saved yet'
    page.locator('#cap-save').click(); page.wait_for_timeout(600)
    got = J("(async () => { const V = await import('./js/vault.js'); const n = [...V.state.notes.values()].find(n => n.url === 'https://example.org/article'); return n && [n.title, n.body, n.inbox]; })()")
    assert got == ['A good read', 'Words I picked', True], got
    # A share from another app's menu: ?text= with the link inside.
    page.goto(BASE.split('#')[0].rstrip('/') + '/?text=' + 'Look%20https%3A%2F%2Fexample.com%2Fx%20now' + '&title=Shared')
    page.wait_for_selector('#p1, #unlock-pass, input[type=password]', timeout=15000)
    page.locator('input[type=password]').first.fill(PASS); page.keyboard.press('Enter')
    page.wait_for_selector('#cap-url', timeout=20000); page.wait_for_timeout(300)
    assert J("document.getElementById('cap-url').value") == 'https://example.com/x'
    assert J("document.getElementById('cap-text').value") == 'Look now'
    assert J("location.search") == '', 'the shared words leave the address'
    # Paste link (the iPad's way: Share > Copy in Safari).
    if J("!!navigator.clipboard?.writeText"):
        ok = J("navigator.clipboard.writeText('see https://example.net/page.').then(() => true, () => false)")
        page.locator('#cap-url').fill('')
        page.locator('#cap-paste').click(); page.wait_for_timeout(300)
        if ok: assert J("document.getElementById('cap-url').value") == 'https://example.net/page', J("document.getElementById('cap-url').value")
    page.keyboard.press('Escape'); page.wait_for_timeout(300)
    # The bookmark in Settings.
    page.goto(BASE + '#/settings'); page.wait_for_selector('#s-bm')
    href = J("document.getElementById('s-bm').getAttribute('href')")
    assert href.startswith('javascript:') and "#/capture?url=" in href and 'noopener' in href, href
    print('from the browser OK')

    # 2b. Sums on their own (the engine).
    res = J(r"""(async () => { const T = await import('./js/tablecalc.js');
      const g = [['', 'A', 'B', 'D'], ['x', 'S$1,200', '10%', '=B*C'], ['y', '€3', '', '=B/0'], ['', '=B', '=SUM(C)', '=Q+']];
      return T.evalGrid(g, { body: 1 }).map(r => r.map(x => x && (x.error || x.text))); })()""")
    assert res[1][3] == 'S$120', res
    assert res[2][3] == 'zero' and res[3][1] == 'loop' and res[3][3] == 'bad', res
    assert res[3][2] == '10%', res

    print('OK')

if __name__ == '__main__':
    mob = len(sys.argv) > 1 and sys.argv[1] == 'phone'
    run(steps, vp=(390, 844) if mob else (1180, 820), mob=mob)
