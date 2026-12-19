"""Version 30.7: tables you can shape.
1. Typed tables: a handle on each column's line (drag to make the column
   wider; the width is kept and used in PDFs); Make columns even (⋯);
   ↑ and ↓ under the table move the row the cursor is in, and single cells
   named in sums follow the row (=B3-C3 becomes =B2-C2).
2. Handwritten tables: with the table selected (Move), a handle on each
   column line: dragging it widens that column and the columns after it,
   with their writing, move along; Undo puts it back; Make columns even.
3. Whiteboards: Table tool; type in cells; sums (=B-C) show answers; Add row
   and Add column; the board's picture export draws the table.
Run: python3 t7c.py [phone|ipad]"""
import sys
from dbg import *

def steps(page):
    J = lambda js, arg=None: page.evaluate(js, arg)
    wide = page.viewport_size['width'] >= 900
    J("import('./js/vault.js').then(V => V.updateDevice({ organise: false }))")

    # 1. Typed tables.
    nid = J(r"""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const R = await import('./js/editor/rich.js');
      const doc = R.mdToDoc('Budget\n\n| Item | Price | Cost | Left |\n|---|---|---|---|\n| Apples | $5 | $3 | =B2-C2 |\n| Pears | $9 | $4 | =B3-C3 |\n| Plums | $2 | $1 | =B-C |');
      return (await V.saveNote(M.newNote({ title: 'Shop', titleAuto: false, doc, body: R.markdownOf(doc), inbox: false }))).id; })()""")
    saved = lambda: J("""(async () => { const V = await import('./js/vault.js'); await new Promise(r => setTimeout(r, 900));
      return V.state.notes.get(%r).doc.content.find(b => b.type === 'table').content.map(r => r.content.map(c => [c.content?.[0]?.content?.[0]?.text || '', c.attrs.colwidth])); })()""" % nid)
    rows = lambda: J("[...document.querySelectorAll('#n-rich table tr')].map(r => [...r.children].map(c => c.innerText.trim()))")
    page.goto(BASE + '#/note/' + nid); page.wait_for_selector('#n-rich table')
    if not wide: page.locator('#n-edit').click(); page.wait_for_timeout(300)
    page.locator('#n-rich td', has_text='Pears').click(); page.wait_for_timeout(400)
    assert page.locator('#n-rich .tt-grip').count() == 3, 'a handle on each inner column line'
    w0 = J("document.querySelector('#n-rich th').getBoundingClientRect().width")
    g = page.locator('#n-rich .tt-grip').first.bounding_box()
    gx, gy = g['x'] + g['width'] / 2, g['y'] + g['height'] / 2
    if wide:
        page.mouse.move(gx, gy); page.mouse.down(); page.mouse.move(gx + 90, gy + 5, steps=6); page.mouse.up()
    else:
        cdp = page.context.new_cdp_session(page)
        for t, x in [('touchStart', gx), ('touchMove', gx + 30), ('touchMove', gx + 60), ('touchEnd', None)]:
            cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if x is None else [{'x': x, 'y': gy}]}); page.wait_for_timeout(60)
    page.wait_for_timeout(300)
    w1 = J("document.querySelector('#n-rich th').getBoundingClientRect().width")
    print('column A', w0, '->', w1)
    assert w1 > w0 + 25, (w0, w1)
    s = saved(); print('saved', s)
    assert all(r[0][1] and r[0][1][0] > 60 for r in s), 'every cell of column A keeps the width'
    # Move the Pears row up: its sum follows it.
    page.locator('#n-rich td', has_text='Pears').click(); page.wait_for_timeout(300)
    page.locator('#n-rich .tt-bar [data-tt=up]').click(); page.wait_for_timeout(400)
    r = rows(); print('moved up', r)
    assert [x[0] for x in r] == ['Item', 'Pears', 'Apples', 'Plums'] and r[1][3] == '$5' and r[2][3] == '$2', r
    s = saved()
    assert s[1][3][0] == '=B2-C2' and s[2][3][0] == '=B3-C3', s
    page.locator('#n-rich .tt-bar [data-tt=up]').click(); page.wait_for_timeout(300)
    assert 'top' in J("document.getElementById('toast').textContent"), 'already under the header'
    page.locator('#n-rich td', has_text='Plums').click(); page.wait_for_timeout(300)
    page.locator('#n-rich .tt-bar [data-tt=down]').click(); page.wait_for_timeout(300)
    assert 'bottom' in J("document.getElementById('toast').textContent")
    # Even widths again.
    page.locator('#n-rich .tt-bar [data-tt=more]').click(); page.wait_for_timeout(300)
    page.locator('.popover [data-even]').click(); page.wait_for_timeout(300)
    assert all(not c[1] for row in saved() for c in row), 'Make columns even clears the widths'
    print('typed tables OK')

    # 2. Handwritten tables: drag a column line.
    ink = J(r"""(async () => {
      const V = await import('./js/vault.js'); const M = await import('./js/model.js');
      const pen = (id, x, y) => ({ id, at: Date.now(), t: 'pen', pen: 'ballpoint', c: '#1B2A38', s: 3, sp: 1, pts: Array.from({ length: 12 }, (_, i) => [x + i * 3, y + 6 * Math.sin(i), 0.5]).flat() });
      const pg = M.newPage({});
      const n = await V.saveNote(M.newNote({ kind: 'ink', title: 'Costs', titleAuto: false, inbox: false, pages: [pg] }));
      const table = { id: 'o_tab', type: 'table', rows: 3, cols: 3, header: true, c: '#4A6E8C', x: 100, y: 200, w: 600, h: 216, rot: 0, t: Date.now(), at: Date.now() };
      await V.savePage(pg.id, { v: 1, strokes: [pen('ka', 130, 300), pen('kb', 330, 300), pen('kc', 530, 300), pen('kout', 130, 600)], objects: [table], tomb: [], at: 0 });
      return { id: n.id, page: pg.id }; })()""")
    data = lambda: J("""import('./js/vault.js').then(async V => { await new Promise(r => setTimeout(r, 900)); V.forgetPageCache?.(); const d = await V.loadPage(%r);
      const o = d.objects.find(o => o.id === 'o_tab'); const x0 = (s) => Math.round(Math.min(...s.pts.filter((_, i) => i %% 3 === 0)));
      return { w: Math.round(o.w), cw: o.cw || null, xs: d.strokes.map(x0).sort((a, b) => a - b) }; })""" % ink['page'])
    page.goto(BASE + '#/note/' + ink['id']); page.wait_for_selector('.ink-page canvas.ink-main'); page.wait_for_timeout(800)
    page.locator('#iv-tools [data-tool=move]').click(); page.wait_for_timeout(150)
    r = J("(() => { const r = document.querySelector('.ink-page').getBoundingClientRect(); return [r.left, r.top, r.width]; })()")
    sc = r[2] / 1000
    page.mouse.click(r[0] + 690 * sc, r[1] + 210 * sc); page.wait_for_timeout(400)
    assert page.locator('.sel-col').count() == 2, 'a handle on each inner column line'
    g = page.locator('.sel-col').first.bounding_box()
    gx, gy = g['x'] + g['width'] / 2, g['y'] + g['height'] / 2
    page.mouse.move(gx, gy); page.mouse.down(); page.mouse.move(gx + 100 * sc, gy, steps=8); page.mouse.up(); page.wait_for_timeout(300)
    d = data(); print('after widening A', d)
    assert abs(d['w'] - 700) <= 3 and d['cw'] and d['cw'][0] > 0.4, d
    assert d['xs'] == [130, 130, 430, 630] or (d['xs'][0] == 130 and d['xs'][1] == 130 and abs(d['xs'][2] - 430) <= 3 and abs(d['xs'][3] - 630) <= 3), 'writing in B and C moved along; A and outside stayed: %s' % d['xs']
    page.locator('#iv-tools [data-act=undo]:visible, .ink-top [data-act=undo]:visible').first.click(); page.wait_for_timeout(300)
    d = data(); print('after undo', d)
    assert d['w'] == 600 and not d['cw'] and d['xs'] == [130, 130, 330, 530], d
    page.locator('#iv-tools [data-act=redo]:visible, .ink-top [data-act=redo]:visible').first.click(); page.wait_for_timeout(300)
    page.mouse.click(r[0] + 690 * sc, r[1] + 210 * sc); page.wait_for_timeout(400)
    page.locator('.sel-bar [data-sel=table]').click(); page.wait_for_timeout(300)
    page.locator('.popover [data-even]').click(); page.wait_for_timeout(300)
    d = data(); print('even', d)
    assert not d['cw'], d
    print('handwritten tables OK')

    # 3. Whiteboards: a table with sums.
    page.goto(BASE + '#/note/new?kind=board'); page.wait_for_selector('.bd-stage'); page.wait_for_timeout(500)
    st = page.locator('#bd-stage').bounding_box()
    page.locator('[data-tool=table]').click(); page.wait_for_timeout(150)
    page.mouse.click(st['x'] + st['width'] / 2, st['y'] + st['height'] / 3)
    page.wait_for_selector('.bo-table td[data-r="0"][data-c="0"] .bt[contenteditable]')
    for i, w in enumerate(['Item', 'Price', 'Cost', 'Apples', '$5', '$3', 'Pears', '$9', '$4']):
        page.keyboard.type(w)
        page.keyboard.press('Tab' if i < 8 else 'Escape'); page.wait_for_timeout(120)
    cells = lambda: J("[...document.querySelectorAll('.bo-table tr')].map(r => [...r.children].map(c => c.innerText.trim()))")
    print('typed', cells())
    assert cells() == [['Item', 'Price', 'Cost'], ['Apples', '$5', '$3'], ['Pears', '$9', '$4']], cells()
    page.locator('#bd-selbar [data-sb=tcol]').click(); page.wait_for_timeout(200)
    cell = lambda r, c: page.locator(f'.bo-table td[data-r="{r}"][data-c="{c}"]')
    cell(0, 3).click(); page.wait_for_selector('.bo-table td[data-c="3"] .bt[contenteditable]')
    page.keyboard.type('Left'); page.keyboard.press('Enter'); page.wait_for_timeout(120)
    page.keyboard.type('=B-C'); page.keyboard.press('Enter'); page.wait_for_timeout(300)
    assert 'Copied the sum' in J("document.getElementById('toast').textContent"), 'the sum goes down the column'
    assert J("document.querySelector('.bo-table td[data-r=\"2\"][data-c=\"3\"] .bt').textContent") == '=B-C', 'the cell being typed in shows its sum'
    page.keyboard.press('Escape'); page.wait_for_timeout(200)
    print('sums', cells())
    assert [r[3] for r in cells()] == ['Left', '$2', '$5'], cells()
    page.locator('#bd-selbar [data-sb=trow]').click(); page.wait_for_timeout(200)
    data = J("""import('./js/vault.js').then(async V => { await new Promise(r => setTimeout(r, 900)); const n = V.state.notes.get(location.hash.split('/')[2].split('?')[0]); V.forgetPageCache?.();
      const d = await V.loadPage(n.pages[0].id); return { cells: d.objects.find(o => o.type === 'table').cells, body: V.state.notes.get(n.id).body, page: n.pages[0].id }; })""")
    print('saved', data['cells'])
    assert data['cells'][3] == ['', '', '', '=B-C'], 'a new row carries the same-row sum'
    assert '| Pears | $9 | $4 | $5 |' in data['body'], data['body']
    # Move Pears up from the table menu, then undo.
    cell(2, 0).click(); page.wait_for_selector('.bo-table td[data-r="2"] .bt[contenteditable]'); page.keyboard.press('Escape'); page.wait_for_timeout(150)
    page.locator('#bd-selbar [data-sb=tmenu]').click(); page.wait_for_timeout(250)
    page.locator('.sheet button', has_text='Move row 3 up').click(); page.wait_for_timeout(250)
    print('moved', cells())
    assert [r[0] for r in cells()][:3] == ['Item', 'Pears', 'Apples'] and [r[3] for r in cells()][:3] == ['Left', '$5', '$2'], cells()
    page.keyboard.press('Control+z'); page.wait_for_timeout(250)
    assert [r[0] for r in cells()][:3] == ['Item', 'Apples', 'Pears'], cells()
    # Wider by the corner handle; the picture of the board draws it.
    w0 = page.locator('.bo-table').bounding_box()['width']
    h = page.locator('.bh-se').bounding_box()
    page.mouse.move(h['x'] + h['width'] / 2, h['y'] + h['height'] / 2); page.mouse.down(); page.mouse.move(h['x'] + 80, h['y'] + 40, steps=5); page.mouse.up(); page.wait_for_timeout(200)
    page.screenshot(path='/tmp/claude-0/s/375804844791/scratchpad/bt.png'); print('handle', h, 'w', w0, page.locator('.bo-table').bounding_box()['width'])
    assert page.locator('.bo-table').bounding_box()['width'] > w0 + 30
    size = J("""import('./js/boarddraw.js').then(async B => { const V = await import('./js/vault.js'); const d = await V.loadPage(%r);
      const c = await B.renderBoardCanvas(d, { widthPx: 800 }); const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let dark = 0; for (let i = 0; i < x.length; i += 4) if (x[i] < 90) dark++; return [c.width, c.height, dark]; })""" % data['page'])
    print('picture', size)
    assert size[1] > 100 and size[2] > 200, 'the table and its words are drawn'
    print('whiteboard tables OK')
    print('OK')

if __name__ == '__main__':
    mob = len(sys.argv) > 1 and sys.argv[1] == 'phone'
    run(steps, vp=(390, 844) if mob else (1180, 820), mob=mob)
