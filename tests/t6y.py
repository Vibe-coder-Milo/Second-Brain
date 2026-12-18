"""Hands-on review fixes (sb-v30.4).
1. All notes shows each note's words under its name (it showed 1, 2, 3), and
   previews leave out Markdown: ==, list marks, table lines; due dates read
   "📅 16 Dec".
2. A quick eraser swipe erases what it crosses (it only checked the spots the
   screen reported and jumped over lines); the precise eraser cuts a straight
   line between its two points.
3. The selection bar after a lasso stays on screen inside a notebook; Delete
   can be reached.
4. Tapping a [[link]] to a note that doesn't exist offers to make it, linked.
5. ==words== brought in as Markdown become a highlight.
6. The line under a handwritten note's name starts with the page.
7. Errors in plain words; a full device says so.
8. Capture stays in sight at the bottom of the iPad side menu.
9. Search with no exact match leads with notes close in meaning.
10. A new notebook's region follows its name.
11. Settings has a menu at the top; Notebooks names every kind of file.
Run: python3 t6y.py [phone|ipad]"""
import sys, re
from dbg import *

def steps(page):
    J = lambda js, arg=None: page.evaluate(js, arg)
    wide = page.viewport_size['width'] >= 900
    J("import('./js/vault.js').then(V => V.updateDevice({ organise: false }))")
    ids = J(r"""(async () => {
      const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const R = await import('./js/editor/rich.js');
      const mk = async (title, md, kw = {}) => { const doc = R.mdToDoc(md); return (await V.saveNote(M.newNote({ title, titleAuto: false, doc, body: R.markdownOf(doc), inbox: false, region: 'career', ...kw }))).id; };
      const out = {};
      out.okr = await mk('Q1 goals', '# Objectives\n\nGrow self-serve signups.\n\n- [ ] Draft key results 📅 2026-12-16\n\n| REIT | Gearing |\n|---|---|\n| CICT | 40% |');
      out.onb = await mk('Onboarding research', 'Customers take three weeks to go live. ==Self-serve setup could halve it.== See [[Pricing ideas]].');
      for (let i = 0; i < 6; i++) await mk('Filler ' + i, 'Words for note ' + i + '.', { region: ['investing', 'travel', 'ideas', 'people', 'career', 'investing'][i] });
      const nb = await V.saveNotebook(M.newNotebook({ title: 'Lectures', region: 'ideas' }));
      out.nb = nb.id;
      const pg = M.newPage({});
      out.ink = (await V.saveNote(M.newNote({ kind: 'ink', title: 'Lecture 1', titleAuto: false, inbox: false, region: 'ideas', notebook: nb.id, pages: [pg] }))).id;
      return out; })()""")

    # 1. All notes previews: words, not the list position; no Markdown.
    page.goto(BASE + '#/notes'); page.wait_for_selector('.row-title'); page.wait_for_timeout(300)
    snips = J("[...document.querySelectorAll('#nq-rows .row-snippet')].map(e => e.textContent)")
    print('previews:', snips[:3])
    assert snips and not any(re.fullmatch(r'\d+', s.strip()) for s in snips), snips
    okr = J("[...document.querySelectorAll('#nq-rows .note-row')].find(a => a.textContent.includes('Q1 goals')).querySelector('.row-snippet').textContent")
    onb = J("[...document.querySelectorAll('#nq-rows .note-row')].find(a => a.textContent.includes('Onboarding research')).querySelector('.row-snippet').textContent")
    print('clean previews:', okr, '|', onb)
    assert '📅 16 Dec' in okr and '2026-12-16' not in okr and '- ' not in okr and '|' not in okr and '---' not in okr, okr
    assert '==' not in onb and 'Self-serve setup could halve it.' in onb, onb

    # 5. ==words== from Markdown are a highlight.
    hl = J(f"import('./js/vault.js').then(V => JSON.stringify(V.state.notes.get('{ids['onb']}').doc).includes('\"highlight\"'))")
    print('==words== became a highlight:', hl); assert hl

    # 4. A [[link]] to a note that doesn't exist: offered, made, linked.
    page.goto(BASE + f"#/note/{ids['onb']}"); page.wait_for_selector('#n-rich .ProseMirror'); page.wait_for_timeout(500)
    page.locator('#n-rich .wikilink.missing:not(.wl-br)').first.click(); page.wait_for_selector('.sheet [data-yes]')
    ask = page.locator('.sheet').inner_text(); print('missing link asks:', ask.splitlines()[0])
    assert 'No note called “Pricing ideas” yet' in ask
    page.locator('.sheet [data-yes]').click(); page.wait_for_timeout(1200)
    made = J(f"""import('./js/vault.js').then(V => {{ const n = [...V.state.notes.values()].find(x => x.title === 'Pricing ideas');
      return n && {{ hash: location.hash, region: n.region, linked: (n.links || []).includes('{ids['onb']}') || (V.state.notes.get('{ids['onb']}').links || []).includes(n.id), id: n.id }}; }})""")
    print('made from the link:', made)
    assert made and made['region'] == 'career' and made['linked'] and made['id'] in made['hash']

    # 6 and 2 and 3: handwritten note in a notebook.
    page.goto(BASE + f"#/notebook/{ids['nb']}?note={ids['ink']}" if wide else BASE + f"#/note/{ids['ink']}")
    page.wait_for_selector('.ink-page canvas.ink-main'); page.wait_for_timeout(1000)
    sub = J("document.querySelector('#iv-sub').textContent"); print('under the name:', sub)
    assert sub.startswith('Page 1 of 1') and 'Lectures' in sub
    def stroke(pts, steps=6):
        r = J("(() => { const r = document.querySelector('.ink-page').getBoundingClientRect(); return [r.left, r.top, r.width / 1000]; })()")
        cx, cy, s = r
        page.mouse.move(cx + pts[0][0] * s, cy + pts[0][1] * s); page.mouse.down()
        for (a, b), (c2, d) in zip(pts, pts[1:]):
            for k in range(1, steps + 1): page.mouse.move(cx + (a + (c2 - a) * k / steps) * s, cy + (b + (d - b) * k / steps) * s)
        page.mouse.up(); page.wait_for_timeout(120)
    count = lambda: J(f"import('./js/vault.js').then(async V => {{ const d = await V.loadPage(V.state.notes.get('{ids['ink']}').pages[0].id); return d.strokes.length; }})")
    for i in range(3): stroke([(100, 200 + i * 40), (300, 190 + i * 40), (500, 205 + i * 40), (700, 195 + i * 40)])
    page.wait_for_timeout(1000); print('lines written:', count()); assert count() == 3
    page.locator('#iv-tools [data-tool=eraser]').click(); page.wait_for_timeout(200)
    stroke([(650, 150), (650, 320)], 2); page.wait_for_timeout(1000)
    n = count(); print('after one quick eraser swipe (2 screen reports):', n); assert n == 0
    page.locator('[data-act=undo] >> visible=true').first.click(); page.wait_for_timeout(900); assert count() == 3
    # The precise eraser cuts a straight two-point line in the middle.
    J(f"""import('./js/vault.js').then(async V => {{ const id = V.state.notes.get('{ids['ink']}').pages[0].id; const d = await V.loadPage(id);
      d.strokes.push({{ id: 'straight', t: 'pen', pen: 'ballpoint', c: '#1B2A38', s: 3, sp: 1, pts: [100, 500, 0.5, 900, 500, 0.5], at: 1 }}); await V.savePage(id, d); }})""")
    page.goto(BASE + '#/today'); page.wait_for_timeout(300)
    page.goto(BASE + f"#/notebook/{ids['nb']}?note={ids['ink']}" if wide else BASE + f"#/note/{ids['ink']}")
    page.wait_for_selector('.ink-page canvas.ink-main'); page.wait_for_timeout(900)
    page.locator('#iv-tools [data-tool=eraser]').click(); page.wait_for_timeout(200)
    page.wait_for_timeout(500); page.keyboard.press('Escape'); page.wait_for_timeout(300); page.locator('#iv-props [data-em=precise]').first.click(); page.wait_for_timeout(200)
    stroke([(500, 470), (500, 530)], 3); page.wait_for_timeout(1000)
    parts = J(f"""import('./js/vault.js').then(async V => {{ const d = await V.loadPage(V.state.notes.get('{ids['ink']}').pages[0].id);
      return d.strokes.filter(s => s.pts.length && s.pts[1] === 500 && s.pts[s.pts.length - 2] === 500 && s.id !== 'straight').length + ':' + d.strokes.some(s => s.id === 'straight'); }})""")
    print('straight line after the precise eraser (pieces:still whole):', parts); assert parts == '2:false', parts
    page.locator('#iv-tools [data-tool=lasso]').click(); page.wait_for_timeout(200)
    stroke([(60, 160), (980, 160), (980, 340), (60, 340), (60, 162)], 8)
    page.wait_for_selector('.sel-bar [data-sel=delete]', timeout=10000); page.wait_for_timeout(200)
    bar = J("""(() => { const b = document.querySelector('.sel-bar').getBoundingClientRect(); const d = document.querySelector('.sel-bar [data-sel=delete]').getBoundingClientRect();
      const box = document.querySelector('.ink-scroll').getBoundingClientRect(); return { l: b.left, r: b.right, dl: d.left, dr: d.right, lo: Math.max(0, box.left), hi: Math.min(innerWidth, box.right), compact: document.querySelector('.sel-bar').classList.contains('compact'), named: !!document.querySelector('.sel-bar')._tips && [...document.querySelectorAll('.sel-bar button')].every((x) => x.getAttribute('aria-label')) }; })()""")
    print('selection bar:', bar)
    assert bar['l'] >= bar['lo'] - 1 and bar['r'] <= bar['hi'] + 1 and bar['dr'] <= bar['hi'] + 1
    assert not bar['compact'] or bar['named'], 'icons-only bar should name its buttons on press and hold'
    page.locator('.sel-bar [data-sel=delete]').click(); page.wait_for_timeout(900)
    print('deleted from the bar, lines left:', count())
    page.keyboard.press('Escape')

    # 7. Plain words for errors.
    words = J("""import('./js/util.js').then(U => { const q = new Error('The quota has been exceeded.'); q.name = 'QuotaExceededError';
      return [U.plainError(q), U.plainError(new TypeError("Cannot read properties of undefined (reading 'x')"), 'Fallback.'), U.plainError(new Error('Couldn’t read that PDF.'))]; })""")
    print('errors:', words)
    assert words[0].startswith('This device is out of space') and words[1] == 'Fallback.' and words[2] == 'Couldn’t read that PDF.'

    # 8. Capture in sight at the bottom of the side menu (iPad), with long lists.
    if wide:
        J("""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const R = await import('./js/editor/rich.js');
          const regions = [...V.state.config.regions]; for (const [id, name] of [['home', 'Home'], ['health', 'Health'], ['money', 'Money'], ['study', 'Study']]) regions.push({ id, name, color: 'slate', keywords: [] });
          await V.saveConfig({ regions });
          for (const r of regions) { const doc = R.mdToDoc('- [ ] A task for ' + r.name); await V.saveNote(M.newNote({ title: 'Tasks ' + r.name, titleAuto: false, doc, body: R.markdownOf(doc), inbox: false, region: r.id })); } })()""")
        page.goto(BASE + '#/today'); page.wait_for_timeout(1200)
        cap = J("""(() => { const b = document.querySelector('.sidebar [data-action=capture]').getBoundingClientRect(); const s = document.querySelector('.sidebar');
          return { top: b.top, bottom: b.bottom, h: innerHeight, scrolls: s.scrollHeight > s.clientHeight }; })()""")
        print('Capture in the side menu:', cap); assert cap['scrolls'] and cap['bottom'] <= cap['h'] and cap['top'] > 0

    # 9. No exact match: notes close in meaning lead.
    for _ in range(90):
        st = J("import('./js/semantic.js').then(S => [S.indexReady(), S.semState.done, S.semState.total])")
        if st[0]: break
        J("import('./js/semantic.js').then(S => S.buildSoon(0))"); page.wait_for_timeout(1500)
    print('search by meaning ready:', st)
    page.goto(BASE + '#/notes?q=customers%20struggle%20getting%20started'); page.wait_for_selector('#nq-meaning .rows', timeout=60000); page.wait_for_timeout(400)
    srch = J("({ empty: document.querySelector('#nq-empty')?.hidden, count: document.querySelector('#nq-count').textContent, head: document.querySelector('#nq-meaning h2').textContent, first: document.querySelector('#nq-meaning .row-title').textContent })")
    print('search with no exact match:', srch)
    assert srch['empty'] is True and 'close in meaning' in srch['count'] and srch['head'] == 'Close in meaning to your words' and 'Onboarding' in srch['first']
    page.goto(BASE + '#/notes?q=zzqqxx'); page.wait_for_timeout(2500)
    shown = J("!document.querySelector('#nq-empty').hidden"); print('nothing at all: the empty message shows', shown)

    # 10. A new notebook's region follows its name.
    page.goto(BASE + '#/notebooks'); page.wait_for_timeout(500)
    page.locator('[data-new]:visible').first.click(); page.wait_for_selector('#nbs-name')
    page.fill('#nbs-name', 'Japan trip 2027'); page.wait_for_timeout(2500)
    g = J("({ region: document.querySelector('#nbs-region').value, hint: !document.querySelector('#nbs-guess').hidden })"); print('Japan trip 2027 ->', g)
    assert g['region'] == 'travel' and g['hint']
    page.fill('#nbs-name', 'Dividend stocks'); page.wait_for_timeout(2500)
    g2 = J("document.querySelector('#nbs-region').value"); print('Dividend stocks ->', g2); assert g2 == 'investing'
    page.select_option('#nbs-region', 'people'); page.fill('#nbs-name', 'Japan trip again'); page.wait_for_timeout(2000)
    g3 = J("document.querySelector('#nbs-region').value"); print('after choosing People yourself ->', g3); assert g3 == 'people'
    page.locator('.sheet [data-cancel]').click(); page.wait_for_timeout(300)

    # 11. Settings menu; Notebooks hint.
    hint = J("document.querySelector('.page .hint [data-import2]')?.parentElement.textContent || ''"); print('notebooks hint:', hint)
    assert 'Word, PowerPoint' in hint
    page.goto(BASE + '#/settings'); page.wait_for_selector('[data-jump=s-backup]')
    names = J("[...document.querySelectorAll('[data-jump]')].map(b => b.textContent)"); print('settings menu:', names)
    page.locator('[data-jump=s-backup]').click(); page.wait_for_timeout(1200)
    top = J("[document.getElementById('s-backup').getBoundingClientRect().top, innerHeight, scrollY]"); print('Backup heading now at', top)
    assert 0 <= top[0] < top[1] - 60 and top[2] > 500
    assert J("document.body.textContent.includes('Refresh search by meaning') && !document.body.textContent.includes('Rebuild the index')")
    print('OK')

if __name__ == '__main__':
    mob = len(sys.argv) > 1 and sys.argv[1] == 'phone'
    run(steps, vp=(390, 844) if mob else (1180, 820), mob=mob)
