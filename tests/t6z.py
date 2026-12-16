"""Version 30.5: the rest of the hands-on review (items 11 to 13, 17 to 20).
1. Typing #word in a typed note makes it a label (a new one if needed, in an
   unused colour); Backspace straight after puts the words back; "#Name" of a
   label you have becomes that label when Markdown comes in. The word "tags"
   is gone: labels, and keywords in the details box.
2. A checklist item whose words give a date ("by Friday") gets that due date
   when the cursor leaves it, with Undo (after which it stays without one);
   the quick task boxes on Today and Tasks read dates too.
3. A handwritten note still called "Notes, <date>" offers its first written
   line as its name: one tap takes it; × keeps the name.
4. Phones: while reading a typed note only the top row of tools shows.
5. An empty typed note offers templates; one fills in headings and title.
6. Keyboard: Ctrl/⌘+K searches, Ctrl/⌘+N (or with Alt) makes a typed note,
   Ctrl/⌘+/ lists the shortcuts.
7. A square drawn at the start of a handwritten line is a task (a circle
   isn't); ticking it in Tasks draws a tick in the square, unticking takes
   it away; a tick drawn in the square marks it done.
Run: python3 t6z.py [phone|ipad]"""
import sys, re
from dbg import *

TYPE_DELAY = 20

def steps(page):
    J = lambda js, arg=None: page.evaluate(js, arg)
    wide = page.viewport_size['width'] >= 900
    J("import('./js/vault.js').then(V => V.updateDevice({ organise: false }))")
    ids = J(r"""(async () => {
      const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const R = await import('./js/editor/rich.js');
      const mk = async (title, md, kw = {}) => { const doc = R.mdToDoc(md); return (await V.saveNote(M.newNote({ title, titleAuto: false, doc, body: R.markdownOf(doc), inbox: false, region: 'career', ...kw }))).id; };
      const out = {};
      out.a = await mk('Portfolio', 'Thinking about #Follow-up and #unknownthing here.');
      out.b = await mk('Plans', 'Start here.');
      return out; })()""")

    # 1a. Markdown "#Name" of a known label became a chip; unknown stayed words.
    doc = J("(async () => { const V = await import('./js/vault.js'); return JSON.stringify(V.state.notes.get(%r).doc); })()" % ids['a'])
    assert '"label":"follow-up"' in doc and '#unknownthing' in doc, doc

    # 1b. Typing #investing then a space makes a new label.
    page.goto(BASE + '#/note/' + ids['b']); page.wait_for_selector('#n-rich .ProseMirror')
    page.locator('#n-rich .ProseMirror p').first.click(); page.wait_for_timeout(400)
    page.keyboard.press('End')
    page.keyboard.type(' I like #investing and #dividends', delay=TYPE_DELAY)
    page.keyboard.press('Backspace')  # no space after #dividends yet: still words
    page.keyboard.type('s ', delay=TYPE_DELAY)
    page.keyboard.press('Backspace')  # straight after: the label goes back to words
    page.keyboard.type(' ok', delay=TYPE_DELAY)
    page.wait_for_timeout(900)
    st = J("""(async () => { const V = await import('./js/vault.js'); const n = V.state.notes.get(%r);
      return { labels: V.state.config.labels.map(l => [l.id, l.name, l.color]), doc: JSON.stringify(n.doc), text: document.querySelector('#n-rich .ProseMirror').textContent, chips: document.querySelectorAll('#n-rich .label-chip').length }; })()""" % ids['b'])
    print('labels:', st['labels'][-2:], 'chips', st['chips'], 'text', st['text'])
    inv = [l for l in st['labels'] if l[1] == 'investing']
    assert inv and inv[0][0] == 'investing', st['labels']
    colours = [l[2] for l in st['labels']]
    assert colours.count(inv[0][2]) == 1, 'new label gets a colour no other label uses'
    assert '"label":"investing"' in st['doc'] and st['chips'] == 1, st
    assert '#dividends' in st['text'], st['text']
    page.wait_for_timeout(4500)
    assert not J("(async () => (await import('./js/vault.js')).state.config.labels.some(l => l.id === 'dividends'))()"), 'a label put back to words goes away'
    # Labels screen lists it.
    page.goto(BASE + '#/labels?l=investing'); page.wait_for_selector('.label-tab'); page.wait_for_timeout(300)
    assert J("[...document.querySelectorAll('.label-tab')].some(b => b.textContent.includes('investing'))")
    # One name: no "tags" in the search box or details.
    page.goto(BASE + '#/notes'); page.wait_for_selector('#nq')
    assert 'labels' in J("document.getElementById('nq').placeholder") and 'tags' not in J("document.getElementById('nq').placeholder")

    # 2a. Checklist item with "by Friday" gets the due date on leaving it.
    page.goto(BASE + '#/note/' + ids['b']); page.wait_for_selector('#n-rich .ProseMirror')
    page.locator('#n-rich .ProseMirror p').first.click(); page.wait_for_timeout(400)
    page.keyboard.press('Control+End'); page.keyboard.press('Enter')
    page.keyboard.type('[ ] Send the report by Friday', delay=TYPE_DELAY)
    page.keyboard.press('Enter'); page.wait_for_timeout(500)
    fri = J("(async () => (await import('./js/doc.js')).findDue('by Friday').iso)()")
    due = J("[...document.querySelectorAll('#n-rich ul[data-type=taskList] .due-chip')].map(b => b.textContent)")
    toast_txt = J("document.getElementById('toast').textContent")
    print('due chips:', due, 'toast:', toast_txt)
    assert len(due) == 1 and 'Undo' in toast_txt
    # Undo takes it off and it doesn't come back.
    page.locator('#toast .toast-act').click(); page.wait_for_timeout(400)
    assert J("document.querySelectorAll('#n-rich .due-chip').length") == 0
    page.keyboard.type('Call the bank tomorrow', delay=TYPE_DELAY)
    page.locator('#n-rich ul[data-type=taskList] li p').first.click(); page.wait_for_timeout(500)
    page.keyboard.press('End'); page.keyboard.type(' soon', delay=TYPE_DELAY)
    page.locator('#n-rich .ProseMirror > p').first.click(); page.wait_for_timeout(800)
    tasks = J("""(async () => { const V = await import('./js/vault.js'); const D = await import('./js/doc.js'); return D.docTasks(V.state.notes.get(%r).doc).map(t => [t.text, t.due]); })()""" % ids['b'])
    print('tasks:', tasks)
    tom = J("(async () => (await import('./js/doc.js')).findDue('tomorrow').iso)()")
    assert [t for t in tasks if 'report' in t[0]][0][1] is None, 'undone stays without a date'
    assert [t for t in tasks if 'bank' in t[0]][0][1] == tom

    # 2b. Quick add on Tasks reads the date.
    page.goto(BASE + '#/tasks'); page.wait_for_selector('#tk-in')
    page.fill('#tk-in', 'Renew passport next week'); page.locator('#tk-add [type=submit]').click(); page.wait_for_timeout(900)
    nw = J("(async () => (await import('./js/doc.js')).findDue('next week').iso)()")
    got = J("""(async () => { const N = await import('./js/notework.js'); return N.allTasks().filter(t => t.text.includes('passport')).map(t => t.due); })()""")
    print('passport due:', got, 'expected', nw)
    assert got == [nw]

    # 3. Name offered from the first written line.
    nid = J(r"""(async () => {
      const V = await import('./js/vault.js'); const M = await import('./js/model.js');
      const a = M.newPage({}); const b = M.newPage({});
      const n1 = await V.saveNote(M.newNote({ kind: 'ink', title: 'Notes, 16 Dec', titleAuto: false, inbox: false, region: 'ideas', pages: [a], hw: { [a.id]: { at: Date.now() + 1e9, lines: [{ k: 'x', t: '16/12' }, { k: 'y', t: 'Meeting with Sam.' }] } } }));
      const n2 = await V.saveNote(M.newNote({ kind: 'ink', title: 'Notes, 15 Dec', titleAuto: false, inbox: false, region: 'ideas', pages: [b], hw: { [b.id]: { at: Date.now() + 1e9, lines: [{ k: 'z', t: 'Budget ideas' }] } } }));
      return [n1.id, n2.id]; })()""")
    page.goto(BASE + '#/note/' + nid[0]); page.wait_for_selector('.name-tip .nt-use', timeout=15000)
    tip = J("document.querySelector('.name-tip .nt-use').textContent"); print('name tip:', tip)
    assert tip == 'Name it “Meeting with Sam”'
    page.locator('.name-tip .nt-use').click(); page.wait_for_timeout(600)
    assert J("(async () => (await import('./js/vault.js')).state.notes.get(%r).title)()" % nid[0]) == 'Meeting with Sam'
    assert J("document.querySelector('.ink-name').textContent") == 'Meeting with Sam' and not J("!!document.querySelector('.name-tip')")
    page.goto(BASE + '#/note/' + nid[1]); page.wait_for_selector('.name-tip .nt-no', timeout=15000)
    page.locator('.name-tip .nt-no').click(); page.wait_for_timeout(300)
    page.goto(BASE + '#/today'); page.wait_for_timeout(400); page.goto(BASE + '#/note/' + nid[1]); page.wait_for_selector('.ink-name'); page.wait_for_timeout(800)
    assert not J("!!document.querySelector('.name-tip')"), '× keeps the name'

    # 4. Phone: one row of tools while reading a typed note, two while editing.
    page.goto(BASE + '#/note/' + ids['a']); page.wait_for_selector('#n-rich .ProseMirror'); page.wait_for_timeout(500)
    rows = lambda: J("[...document.querySelectorAll('.note-bars #n-tools, .note-bars #n-fprops')].map(r => r.getBoundingClientRect().height > 0)")
    reading = rows(); print('rows while reading:', reading)
    page.locator('#n-edit').click(); page.wait_for_timeout(500)
    editing_rows = rows(); print('rows while editing:', editing_rows)
    assert editing_rows == [True, True]
    assert reading == ([True, False] if not wide else [True, True])
    page.locator('#n-edit').click(); page.wait_for_timeout(500)

    # 5. Templates in an empty typed note.
    page.goto(BASE + '#/note/new'); page.wait_for_selector('#n-tpl [data-tpl=meeting]', timeout=10000)
    names = J("[...document.querySelectorAll('#n-tpl [data-tpl]')].map(b => b.textContent)"); print('templates:', names)
    page.locator('#n-tpl [data-tpl=meeting]').click(); page.wait_for_timeout(1500)
    got = J("""({ title: document.getElementById('n-title').value, heads: [...document.querySelectorAll('#n-rich h2')].map(h => h.textContent), tpl: document.getElementById('n-tpl').hidden })""")
    print('after template:', got)
    assert got['title'].startswith('Meeting, ') and got['heads'][:2] == ['Who', 'Agenda'] and 'Actions' in got['heads'] and got['tpl']
    page.keyboard.type('Sam and Lee', delay=TYPE_DELAY)
    print('after typing:', J("[document.activeElement.className, document.activeElement.id, document.querySelector('#n-rich .ProseMirror').innerText.slice(0, 60), document.getElementById('n-title').value]"))
    for _ in range(40):
        if J("""import('./js/vault.js').then(V => [...V.state.notes.values()].some(n => (n.title || '').startsWith('Meeting, ') && n.body.includes('Sam and Lee')))"""): break
        page.wait_for_timeout(200)
    saved = J("""(async () => { const V = await import('./js/vault.js'); return [...V.state.notes.values()].filter(n => (n.title || '').startsWith('Meeting, ')).map(n => n.body); })()""")
    print('saved meeting:', saved)
    print('saved meeting:', saved, J("[location.hash, document.getElementById('n-save')?.textContent, document.querySelectorAll('#n-rich').length]"))
    assert len(saved) == 1 and 'Sam and Lee' in saved[0] and '## Who' in saved[0]

    # 6. Keyboard shortcuts.
    page.goto(BASE + '#/today'); page.wait_for_timeout(600)
    page.keyboard.press('Control+k'); page.wait_for_timeout(800)
    assert J("location.hash.startsWith('#/notes') && document.activeElement && document.activeElement.id === 'nq'")
    page.keyboard.press('Escape'); page.evaluate("document.activeElement.blur()")
    page.keyboard.press('Control+Alt+n'); page.wait_for_timeout(800)
    assert J("location.hash") == '#/note/new', J("location.hash")
    page.goto(BASE + '#/today'); page.wait_for_timeout(500)
    page.keyboard.press('Control+/'); page.wait_for_timeout(500)
    keys = J("[...document.querySelectorAll('.keys dd')].map(d => d.textContent)"); print('shortcut list:', keys[:3])
    assert 'Search your notes' in keys
    page.keyboard.press('Escape'); page.wait_for_timeout(300)

    # 7. Boxes drawn on a handwritten page are tasks.
    res = J(r"""(async () => {
      const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const H = await import('./js/handwriting.js'); const N = await import('./js/notework.js');
      const pen = (id, pts) => ({ id, at: Date.now(), t: 'pen', pen: 'ballpoint', c: '#1B2A38', s: 3, sp: 1, pts: pts.flatMap(([x, y]) => [x, y, 0.5]) });
      const along = (pts, k = 10) => { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < k; j++) { const f = j / k; out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]); } out.push(pts[pts.length - 1]); return out; };
      const wave = (x0, y, len) => Array.from({ length: 40 }, (_, i) => [x0 + i * len / 40, y + 10 * Math.sin(i / 2)]);
      const square = pen('sq', along([[60, 100], [92, 101], [91, 132], [61, 131], [60, 102]]));
      const circle = pen('ci', Array.from({ length: 48 }, (_, i) => [76 + 16 * Math.cos(i / 47 * 2 * Math.PI), 216 + 16 * Math.sin(i / 47 * 2 * Math.PI)]));
      const words1 = [pen('w1', wave(110, 116, 120)), pen('w2', wave(250, 116, 140))];
      const words2 = [pen('w3', wave(110, 216, 200))];
      const pg = M.newPage({});
      const n = await V.saveNote(M.newNote({ kind: 'ink', title: 'Errands', titleAuto: false, inbox: false, region: 'ideas', pages: [pg] }));
      const strokes = [square, circle, ...words1, ...words2];
      await V.savePage(pg.id, { strokes, objects: [], tomb: [] });
      const lines = H.groupLines(strokes);
      const k1 = lines.find(l => l.ids.includes('w1'));
      const hw = { [pg.id]: { at: Date.now() + 1e9, lines: lines.map(l => ({ k: H.lineKey(l.ids), t: l === k1 ? 'Buy stamps tomorrow' : 'Not a task' })) } };
      await V.saveNote({ ...V.state.notes.get(n.id), hw });
      await N.refreshInkSummary(n.id);
      const tasks = () => N.allTasks().filter(t => t.note.id === n.id);
      const before = tasks().map(t => [t.text, t.checked, t.due]);
      const lineIds = lines.map(l => l.ids);
      await N.setTask(tasks()[0], { checked: true });
      const d1 = await V.loadPage(pg.id);
      const ticked = tasks().map(t => [t.checked, !!t.doneAt]);
      await N.setTask(tasks()[0], { checked: false });
      const d2 = await V.loadPage(pg.id);
      const unticked = tasks().map(t => t.checked);
      let dateMsg = '';
      try { await N.setTask(tasks()[0], { due: '2026-12-31' }); } catch (e) { dateMsg = e.message; }
      return { id: n.id, before, lineIds, strokes1: d1.strokes.length, ticked, strokes2: d2.strokes.length, tomb2: d2.tomb.length, unticked, dateMsg, tom: (await import('./js/doc.js')).findDue('tomorrow').iso };
    })()""")
    print('boxes:', res)
    assert res['before'] == [['Buy stamps tomorrow', False, res['tom']]], 'one task (the circle is not a box), with its date'
    assert not any('sq' in ids for ids in res['lineIds']), 'the box is not read as writing'
    assert res['strokes1'] == 6 and res['ticked'] == [[True, True]]
    assert res['strokes2'] == 5 and res['tomb2'] >= 1 and res['unticked'] == [False]
    assert 'write the date' in res['dateMsg']
    # It shows in Tasks.
    page.goto(BASE + '#/tasks'); page.wait_for_timeout(800)
    assert J("document.body.textContent.includes('Buy stamps tomorrow')")
    print('OK')

if __name__ == '__main__':
    mob = len(sys.argv) > 1 and sys.argv[1] == 'phone'
    run(steps, vp=(390, 844) if mob else (1180, 820), mob=mob)
