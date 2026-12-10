"""Nothing lost between devices (sb-v30.2). A computer and an iPad share a vault
through the stand-in GitHub.
1. Typing in a note while the same note changes on the other device: nothing
   typed since the last save, the editor shows the other version (it used to
   save over it); typed meanwhile, both versions are kept (conflict copy).
   Today's note too, even while its editor has the focus.
2. Notes missing from the GitHub copy that weren't in Recently deleted: kept in
   Recently deleted here (not uploaded) and put back with their pages; empty
   notes just go; 25 at once are held until "Keep them" (back to GitHub) or
   "Remove here too".
3. GitHub cutting the file list short (`truncated`): nothing looks deleted.
4. A sealed note changed on both devices while sealed notes are locked: the
   other version isn't overwritten; it waits, then both are kept.
5. Words typed just before the app is put away reach GitHub at once."""
import os, time
from playwright.sync_api import sync_playwright, expect
from mockgh import MockRepo, install
SP = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(SP, 'shots5')
BASE = 'http://127.0.0.1:8765/'; PASS = 'harbour lights fold four'; SEAL = 'quiet orchid ledger nine'
repo = MockRepo(); errors = []
def watch(page, tag):
    page.on('console', lambda m: m.type == 'error' and 'Service Worker' not in m.text and errors.append(f'[{tag}] {m.text}'))
    page.on('pageerror', lambda e: errors.append(f'[{tag}] PAGEERROR {e}'))
def sync(page): return page.evaluate("import('./js/sync.js').then(m => m.syncNow()).then(() => 'ok', e => 'ERR ' + (e.message || e))")
def wait_until(fn, what, timeout=20, page=None):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if fn(): return round(time.time() - t0, 1)
        page.wait_for_timeout(200)
    raise AssertionError('timed out: ' + what)
def drop_from_repo(paths, msg='Removed elsewhere'):
    # Another device (or someone with the token) removes files from the GitHub copy.
    t = dict(repo.trees[repo.commits[repo.head]['tree']])
    for p in paths: t.pop(p, None)
    repo.head = repo._commit(repo._tree(t), [repo.head], msg)
in_repo = lambda path: path in repo.files()
BODY = "(id) => import('./js/vault.js').then(V => (V.state.notes.get(id) || V.state.bin.get(id) || {}).body)"
COPIES = "() => import('./js/vault.js').then(V => [...V.state.notes.values()].filter(n => /conflict copy/.test(n.title)).map(n => n.body))"
def make(page, md, **kw):
    return page.evaluate("""async ([md, kw]) => { const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const R = await import('./js/editor/rich.js');
      const doc = md == null ? null : R.mdToDoc(md);
      const n = await V.saveNote(M.newNote({ title: 'Note', titleAuto: false, region: 'career', inbox: false, ...(doc ? { doc, body: R.markdownOf(doc) } : {}), ...kw })); return n.id; }""", [md, kw])
def add_line(page, nid, line):
    page.evaluate("""async ([id, line]) => { const V = await import('./js/vault.js'); const R = await import('./js/editor/rich.js'); const n = V.state.notes.get(id);
      const doc = R.mdToDoc(n.body + '\\n\\n' + line); await V.saveNote({ ...n, doc, body: R.markdownOf(doc) }); }""", [nid, line])
def open_and_type(page, nid, words):
    page.goto(BASE + f'#/note/{nid}'); page.wait_for_selector('#n-rich .ProseMirror'); page.wait_for_timeout(600)
    page.locator('#n-rich .ProseMirror').click(); page.wait_for_timeout(300)
    page.keyboard.press('Control+End'); page.keyboard.type(words)

with sync_playwright() as p:
    b = p.chromium.launch()
    os.makedirs(OUT, exist_ok=True)
    A = b.new_context(viewport={'width': 1280, 'height': 800}, service_workers='block'); install(A, repo); a = A.new_page(); watch(a, 'computer')
    a.goto(BASE); a.get_by_text('Start a new second brain').click()
    a.fill('#p1', PASS); a.fill('#p2', PASS); a.check('#ack')
    a.get_by_role('button', name='Create my second brain').click(); a.wait_for_selector('.today-page', timeout=20000)
    a.evaluate(f"import('./js/vault.js').then(V => V.setupSealed('{SEAL}'))")
    shop = make(a, 'eggs', title='Shopping')
    plan = make(a, 'Step one', title='Plan')
    keep = make(a, 'Ideas worth keeping', title='Ideas')
    empty = make(a, None, title='', titleAuto=True)
    ink = a.evaluate("""async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const page = M.newPage({});
      const n = await V.saveNote(M.newNote({ kind: 'ink', title: 'Sketch', titleAuto: false, region: 'career', inbox: false, pages: [page] }));
      await V.savePage(page.id, { v: 1, strokes: [{ id: 'k1', t: 'pen', pen: 'fountain', c: '#1B2A38', s: 3, sp: 1, pts: [100,100,0.5,200,140,0.5] }], objects: [], tomb: [], at: 0 });
      return { id: n.id, page: page.id }; }""")
    many = [make(a, f'Item {i}', title=f'Many {i}') for i in range(25)]
    secret = a.evaluate("""async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const R = await import('./js/editor/rich.js');
      const doc = R.mdToDoc('first secret'); const n = await V.saveNote(M.newNote({ title: 'Diary', titleAuto: false, region: 'people', inbox: false, sealed: true, doc, body: R.markdownOf(doc) })); return n.id; }""")
    a.goto(BASE + '#/settings'); a.fill('#s-token', 'test-token'); a.get_by_role('button', name='Connect').click()
    expect(a.locator('#toast')).to_contain_text('Connected and synced', timeout=30000)

    B = b.new_context(viewport={'width': 1180, 'height': 820}, service_workers='block'); install(B, repo); bp = B.new_page(); watch(bp, 'iPad')
    bp.goto(BASE); bp.get_by_text('Set up from another device').click()
    bp.fill('#j-token', 'test-token'); bp.fill('#jp', PASS)
    bp.get_by_role('button', name='Connect and download').click()
    expect(bp.locator('.sidebar')).to_be_visible(timeout=30000)
    wait_until(lambda: bp.evaluate(BODY, shop) == 'eggs', 'iPad has the notes', page=bp)

    # ---- 1a. Nothing new typed when the other version arrives: the editor shows it.
    open_and_type(bp, shop, ' bread'); bp.wait_for_timeout(1500); assert sync(bp) == 'ok'
    assert sync(a) == 'ok'; add_line(a, shop, 'milk'); assert sync(a) == 'ok'
    assert sync(bp) == 'ok'; bp.wait_for_timeout(300)
    shown = bp.locator('#n-rich .ProseMirror').inner_text()
    print('iPad editor after the computer added milk:', repr(shown))
    assert 'milk' in shown and 'bread' in shown, 'the editor shows the other device\'s line while editing'
    bp.keyboard.type(' jam'); bp.wait_for_timeout(1500); assert sync(bp) == 'ok'; assert sync(a) == 'ok'
    final = a.evaluate(BODY, shop); print('computer after both synced:', repr(final))
    assert 'milk' in final and 'jam' in final and 'bread' in final

    # ---- 1b. Words typed here that aren't saved yet when the note changes:
    # both kept (this goes through the editor's own check; a local save stands
    # in for the other device so the timing is certain).
    open_and_type(bp, plan, ' and two')
    add_line(bp, plan, 'Step from the computer')  # arrives while ' and two' waits for its save
    bp.wait_for_timeout(1500)
    mine, copies = bp.evaluate(BODY, plan), bp.evaluate(COPIES)
    print('plan:', repr(mine), 'copies:', copies)
    assert 'and two' in mine and any('Step from the computer' in c for c in copies), 'both versions kept'
    expect(bp.locator('#toast')).to_contain_text('conflict copy')

    # ---- 1c. Today's note, with the cursor in it.
    a.evaluate("import('./js/notework.js').then(W => W.ensureDaily())"); assert sync(a) == 'ok'
    assert sync(bp) == 'ok'
    bp.goto(BASE + '#/today'); bp.wait_for_selector('#t-rich .ProseMirror'); bp.wait_for_timeout(500)
    bp.locator('#t-rich .ProseMirror').click(); bp.wait_for_timeout(300)
    a.evaluate("""async () => { const V = await import('./js/vault.js'); const W = await import('./js/notework.js'); const R = await import('./js/editor/rich.js');
      const n = W.dailyNote(W.isoToday()); const doc = R.mdToDoc('Called the bank'); await V.saveNote({ ...n, doc, body: R.markdownOf(doc) }); }""")
    assert sync(a) == 'ok'; assert sync(bp) == 'ok'; bp.wait_for_timeout(600)
    today = bp.locator('#t-rich .ProseMirror').inner_text(); print('iPad Today after the computer wrote:', repr(today))
    assert 'Called the bank' in today, 'Today shows the other device\'s words even with the cursor in it'
    bp.screenshot(path=f'{OUT}/v-today.png')

    # ---- 2a. One note and a handwritten note gone from GitHub without Recently deleted.
    assert sync(bp) == 'ok'
    drop_from_repo([f'notes/{keep}.json', f"notes/{ink['id']}.json", f"files/{ink['page']}.bin", f'notes/{empty}.json'])
    bp.goto(BASE + '#/today'); bp.wait_for_timeout(300)
    assert sync(bp) == 'ok'
    expect(bp.locator('#toast')).to_contain_text('in Recently deleted here', timeout=5000)
    binned = bp.evaluate("import('./js/vault.js').then(V => [...V.state.bin.keys()])")
    print('iPad Recently deleted:', binned)
    assert keep in binned and ink['id'] in binned and empty not in binned, 'kept, except the empty note'
    assert bp.evaluate(f"import('./js/vault.js').then(V => !V.state.notes.has('{empty}'))")
    assert not in_repo(f'notes/{keep}.json'), 'kept here only, not uploaded again'
    assert sync(bp) == 'ok' and not in_repo(f'notes/{keep}.json'), 'still not uploaded on the next sync'
    bp.goto(BASE + '#/deleted'); bp.wait_for_selector(f'[data-forever="{keep}"]'); bp.screenshot(path=f'{OUT}/v-deleted.png')
    bp.evaluate(f"""async () => {{ const V = await import('./js/vault.js'); await V.restore('{keep}'); await V.restore('{ink['id']}'); }}""")
    assert sync(bp) == 'ok'
    assert in_repo(f'notes/{keep}.json') and in_repo(f"notes/{ink['id']}.json") and in_repo(f"files/{ink['page']}.bin"), 'put back: uploaded again with its page'
    assert sync(a) == 'ok'
    strokes = a.evaluate(f"""async () => {{ const V = await import('./js/vault.js'); V.forgetPageCache(); return (await V.loadPage('{ink['page']}')).strokes.length; }}""")
    assert a.evaluate(BODY, keep) == 'Ideas worth keeping' and strokes == 1, 'the computer has them back, writing included'

    # ---- 2b. 25 at once: held, Keep them.
    drop_from_repo([f'notes/{i}.json' for i in many], 'Emptied')
    bp.goto(BASE + '#/today'); bp.wait_for_timeout(300)
    assert sync(bp) == 'ok'
    bp.wait_for_selector('.notice[data-kind=removals]', timeout=5000)
    assert bp.evaluate(f"import('./js/vault.js').then(V => {many}.every(id => V.state.notes.has(id)))"), 'nothing removed'
    print('notice:', bp.locator('.notice[data-kind=removals]').inner_text())
    bp.screenshot(path=f'{OUT}/v-held.png')
    bp.locator('[data-notice=keep]').click()
    wait_until(lambda: all(in_repo(f'notes/{i}.json') for i in many), 'kept notes back on GitHub', page=bp)
    assert bp.locator('.notice[data-kind=removals]').count() == 0
    # ...and again, Remove here too.
    drop_from_repo([f'notes/{i}.json' for i in many], 'Emptied again')
    assert sync(bp) == 'ok'
    bp.wait_for_selector('.notice[data-kind=removals]', timeout=5000)
    bp.locator('[data-notice=remove]').click()
    bp.locator('.sheet .btn-danger').click()
    wait_until(lambda: bp.evaluate(f"import('./js/vault.js').then(V => {many}.every(id => !V.state.notes.has(id) && !V.state.bin.has(id)))"), 'removed here too', page=bp)
    assert sync(bp) == 'ok' and not any(in_repo(f'notes/{i}.json') for i in many)
    # The computer asks too (it can't know the iPad already decided), then removes them.
    assert sync(a) == 'ok' and a.evaluate("import('./js/vault.js').then(V => V.state.sync.removals?.unexpected)") == 25
    a.evaluate("import('./js/sync.js').then(S => S.applyRemovals())")
    assert a.evaluate(f"import('./js/vault.js').then(V => {many}.every(id => !V.state.notes.has(id)))"), 'the computer as well'
    assert sync(a) == 'ok' and a.evaluate("import('./js/vault.js').then(V => V.state.sync.removals)") is None

    # ---- 3. GitHub cuts the list short.
    repo.truncate_after = 3
    late = make(a, 'After the cut', title='Late')
    assert sync(a) == 'ok' and sync(bp) == 'ok'
    n_ipad = bp.evaluate("import('./js/vault.js').then(V => V.state.notes.size)")
    assert bp.evaluate(BODY, late) == 'After the cut' and bp.evaluate(BODY, shop) and n_ipad > 4, 'nothing looked deleted'
    print('cut-short list: iPad still has', n_ipad, 'notes')
    repo.truncate_after = None

    # ---- 4. Sealed note changed on both, sealed notes locked on the iPad.
    assert sync(bp) == 'ok'
    bp.evaluate(f"""async () => {{ const V = await import('./js/vault.js'); const R = await import('./js/editor/rich.js'); await V.unlockSealed('{SEAL}');
      const n = V.state.notes.get('{secret}'); const doc = R.mdToDoc('ipad secret'); await V.saveNote({{ ...n, doc, body: R.markdownOf(doc) }}); V.lockSealed(); }}""")
    a.evaluate(f"""async () => {{ const V = await import('./js/vault.js'); const R = await import('./js/editor/rich.js'); await V.unlockSealed('{SEAL}');
      const n = V.state.notes.get('{secret}'); const doc = R.mdToDoc('computer secret'); await V.saveNote({{ ...n, doc, body: R.markdownOf(doc) }}); }}""")
    assert sync(a) == 'ok'
    before = repo.trees[repo.commits[repo.head]['tree']][f'notes/{secret}.json']
    bp.goto(BASE + '#/today'); assert sync(bp) == 'ok'
    after = repo.trees[repo.commits[repo.head]['tree']][f'notes/{secret}.json']
    assert before == after, 'the computer\'s sealed version is not overwritten while sealed notes are locked'
    bp.wait_for_selector('.notice[data-kind=sealed]', timeout=5000)
    bp.locator('[data-notice=sealed]').click()
    bp.locator('.sheet input[type=password]').fill(SEAL); bp.locator('.sheet .btn-primary').click()
    wait_until(lambda: bp.locator('.notice[data-kind=sealed]').count() == 0, 'sealed notice gone after opening', page=bp)
    assert sync(bp) == 'ok'; assert sync(a) == 'ok'
    texts = sorted([a.evaluate(BODY, secret)] + [c for c in a.evaluate(COPIES) if 'secret' in c])
    print('sealed versions on the computer:', texts)
    assert texts == ['computer secret', 'ipad secret'], 'both sealed versions kept'

    # ---- 5. Typed and put away at once: on GitHub within a moment.
    open_and_type(bp, shop, ' last-second')
    HIDE = "(v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }"
    head0 = repo.head
    bp.evaluate(HIDE, 'hidden')
    t = wait_until(lambda: repo.head != head0, 'sent as the app is put away', 3, page=bp)
    print('last words sent', t, 's after hiding')
    bp.evaluate(HIDE, 'visible')
    assert sync(a) == 'ok' and 'last-second' in a.evaluate(BODY, shop)
    b.close()
print('errors:', errors)
assert not errors
print('ok')
