"""Years of notes (sb-v30.3).
1. Sync reads only each file's details, never every page: with the
   whole-device reader switched off it still syncs, and sends one changed
   page by reading just that page. A device from before 30.3 gets the
   details list filled once, from the files already there.
2. A handwritten note being written goes up when you leave it (or Sync now,
   or the app is put away), not after every pause; it's saved on the device
   all along, and the status line says so.
3. The backup is built a file at a time (one line each) and restores on a new
   device with its handwriting; a backup from before 30.3 still restores.
   "Export everything as Markdown" makes a zip with notes and page pictures.
4. Each unlock asks the device to protect the app's storage."""
import os, io, json, time, zipfile
from playwright.sync_api import sync_playwright, expect
from mockgh import MockRepo, install
SP = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(SP, 'shots5'); os.makedirs(OUT, exist_ok=True)
BASE = 'http://127.0.0.1:8765/'; PASS = 'harbour lights fold four'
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
def stroke(page, pts):
    page.mouse.move(*pts[0]); page.mouse.down()
    for q in pts[1:]: page.mouse.move(*q, steps=4)
    page.mouse.up()
def create(page):
    page.goto(BASE); page.get_by_text('Start a new second brain').click()
    page.fill('#p1', PASS); page.fill('#p2', PASS); page.check('#ack')
    page.get_by_role('button', name='Create my second brain').click(); page.wait_for_selector('.today-page', timeout=20000)
INK = """async ([title, n]) => { const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const pages = [];
  for (let i = 0; i < n; i++) { const pg = M.newPage({}); pages.push(pg);
    await V.savePage(pg.id, { ...V.emptyPageData(), strokes: [{ id: 'k' + i, t: 'pen', pen: 'ballpoint', c: '#1B2A38', s: 3, sp: 1, pts: [100, 100 + i, 0.5, 300, 140 + i, 0.5], at: 1 }] }); }
  const note = await V.saveNote(M.newNote({ kind: 'ink', title, titleAuto: false, region: 'career', inbox: false, pages })); return [note.id, pages.map((p) => p.id)]; }"""
STROKES = "(pid) => import('./js/vault.js').then(V => V.loadPage(pid)).then(d => d.strokes.length)"
page_in_repo = lambda pid: f'files/{pid}.bin' in repo.files()

with sync_playwright() as p:
    b = p.chromium.launch()

    # ---- 1b first: a device from before 30.3 (no details list) gets one.
    O = b.new_context(service_workers='block'); op = O.new_page(); watch(op, 'old')
    op.route(BASE + 't6x-blank.html', lambda r: r.fulfill(status=200, content_type='text/html', body='<!doctype html><title>x</title>'))
    op.goto(BASE + 't6x-blank.html')
    op.evaluate("""() => new Promise((res, rej) => { const q = indexedDB.open('second-brain', 2);
      q.onupgradeneeded = () => { const db = q.result; db.createObjectStore('meta'); db.createObjectStore('records', { keyPath: 'id' }); db.createObjectStore('local', { keyPath: 'id' });
        const f = db.createObjectStore('files', { keyPath: 'id' });
        for (let i = 0; i < 3; i++) f.put({ id: 'p_old' + i, k: 'm', type: 'application/x-ink', data: new Uint8Array(1000 + i).buffer, rev: 2, dirty: i === 1, deleted: false, remoteSha: 'abc' + i }); };
      q.onsuccess = () => { q.result.close(); res(); }; q.onerror = () => rej(q.error); })""")
    got = op.evaluate("import('./js/db.js').then(D => D.files.list()).then(l => l.map(f => [f.id, f.size, f.dirty, 'data' in f]).sort())")
    assert got == [['p_old0', 1000, False, False], ['p_old1', 1001, True, False], ['p_old2', 1002, False, False]], got
    O.close()
    print('older device: details list filled from the 3 files there, without their contents')

    A = b.new_context(viewport={'width': 1180, 'height': 820}, service_workers='block', accept_downloads=True); install(A, repo)
    A.add_init_script("window.__persistAsked = 0; if (navigator.storage) navigator.storage.persist = () => { window.__persistAsked++; return Promise.resolve(false); };")
    a = A.new_page(); watch(a, 'iPad')
    create(a)
    nid, pids = a.evaluate(INK, ['Lecture', 30])
    typed = a.evaluate("""async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const R = await import('./js/editor/rich.js');
      const doc = R.mdToDoc('Plan for the week'); return (await V.saveNote(M.newNote({ title: 'Week', titleAuto: false, region: 'career', inbox: false, doc, body: R.markdownOf(doc) }))).id; }""")
    a.goto(BASE + '#/settings'); a.fill('#s-token', 'test-token'); a.get_by_role('button', name='Connect').click()
    expect(a.locator('#toast')).to_contain_text('Connected and synced', timeout=30000)
    assert all(page_in_repo(x) for x in pids)

    # ---- 1. Sync never reads every file; one changed page is the only one read.
    a.evaluate("""async () => { const D = await import('./js/db.js'); window.__reads = [];
      D.files.all = () => { throw new Error('sync read every file'); };
      const get = D.files.get; D.files.get = (id) => { window.__reads.push(id); return get(id); }; }""")
    a.evaluate("""async (pid) => { const V = await import('./js/vault.js'); const d = await V.loadPage(pid);
      await V.savePage(pid, { ...d, strokes: [...d.strokes, { id: 'k-new', t: 'pen', pen: 'ballpoint', c: '#1B2A38', s: 3, sp: 1, pts: [100, 400, 0.5, 300, 420, 0.5], at: 2 }] }); }""", pids[3])
    a.evaluate("window.__reads = []")
    assert sync(a) == 'ok'
    reads = a.evaluate("window.__reads")
    assert set(reads) == {pids[3]}, reads  # read to send it, then to mark it sent
    print('sync: read only the one changed page of 30 (and never all of them)')

    # ---- 2. Writing: held while the note is open, sent on leaving.
    a.goto(BASE + f'#/note/{nid}'); a.wait_for_selector('.ink-page canvas'); a.wait_for_timeout(800)
    assert sync(a) == 'ok'  # opening may save the note (page summary); start clean
    before = repo.blobs.copy()
    sha0 = repo.files()[f'files/{pids[0]}.bin']
    box = a.locator('.ink-page').first.bounding_box(); X = lambda u: box['x'] + u * box['width'] / 1000; Y = lambda u: box['y'] + u * box['width'] / 1000
    stroke(a, [(X(150), Y(250)), (X(300), Y(230)), (X(450), Y(260))])
    a.wait_for_timeout(1200)
    a.evaluate("import('./js/sync.js').then(S => S.syncNow({ quiet: true }))")  # what the 4-second pause does
    a.wait_for_timeout(5500)  # and the pause itself
    assert repo.files()[f'files/{pids[0]}.bin'] == sha0, 'held while writing'
    assert a.evaluate(STROKES, pids[0]) == 2, 'saved on the iPad meanwhile'
    expect(a.locator('.sync-line')).to_contain_text('The open note syncs when you leave it', timeout=5000)
    a.screenshot(path=f'{OUT}/x-held.png')
    print('writing: kept on the iPad while the note is open; the status line says so')
    stroke(a, [(X(150), Y(330)), (X(300), Y(310)), (X(450), Y(340))])
    a.wait_for_timeout(1000)
    t = time.time()
    a.goto(BASE + '#/notes'); a.wait_for_selector('.row-title')
    wait_until(lambda: repo.files()[f'files/{pids[0]}.bin'] != sha0, 'sent after leaving the note', 15, a)
    print(f'left the note: sent in {time.time() - t:.1f} s')
    sent = repo.files()[f'files/{pids[0]}.bin']
    # Sync now while writing sends at once.
    a.goto(BASE + f'#/note/{nid}'); a.wait_for_selector('.ink-page canvas'); a.wait_for_timeout(800)
    box = a.locator('.ink-page').first.bounding_box()
    stroke(a, [(X(150), Y(420)), (X(300), Y(400)), (X(450), Y(430))])
    a.wait_for_timeout(1000)
    assert sync(a) == 'ok'
    assert repo.files()[f'files/{pids[0]}.bin'] != sent, 'Sync now sends the open note'
    print('Sync now: the open note goes up at once')
    # Put away: sent at once.
    sent = repo.files()[f'files/{pids[0]}.bin']
    stroke(a, [(X(150), Y(500)), (X(300), Y(480)), (X(450), Y(510))])
    a.wait_for_timeout(800)
    a.evaluate("Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange'))")
    wait_until(lambda: repo.files()[f'files/{pids[0]}.bin'] != sent, 'sent when the app is put away', 10, a)
    a.evaluate("delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange'))")
    a.goto(BASE + '#/notes'); a.wait_for_selector('.row-title'); a.wait_for_timeout(500)
    print('put away: sent at once')

    # ---- 3. Backup a file at a time; restores (and an old-style one too).
    a.goto(BASE + '#/settings'); a.wait_for_selector('[data-act=backup]')
    with a.expect_download() as dl:
        a.click('[data-act=backup]')
    bpath = os.path.join(OUT, 'x-backup.json'); dl.value.save_as(bpath)
    lines = open(bpath).read().strip().split('\n')
    head = json.loads(lines[0])
    assert head['format'] == 'second-brain-backup' and head['v'] == 2 and 'records' not in head
    nfiles = sum(1 for l in lines[1:] if '"f":' in l[:6]); nrecs = sum(1 for l in lines[1:] if '"r":' in l[:6])
    assert nfiles >= 30 and nrecs >= 2, (nfiles, nrecs)
    assert 'Lecture' not in open(bpath).read(), 'still encrypted'
    print(f'backup: {len(lines)} lines ({nrecs} notes, {nfiles} files), encrypted')
    old = a.evaluate("""async () => { const D = await import('./js/db.js'); const V = await import('./js/vault.js'); const U = await import('./js/util.js');
      const recs = (await D.records.all()).filter(r => !r.deleted).map(r => ({ id: r.id, env: r.env }));
      const fls = []; for (const m of await D.files.list()) { const f = await D.files.get(m.id); fls.push({ id: f.id, k: f.k, type: f.type, data: U.bytesToB64(f.data) }); }
      return JSON.stringify({ format: 'second-brain-backup', v: 1, exportedAt: new Date().toISOString(), keyring: V.state.keyring, records: recs, files: fls }); }""")
    opath = os.path.join(OUT, 'x-backup-v1.json'); open(opath, 'w').write(old)
    for path, label in [(bpath, 'new'), (opath, 'from before 30.3')]:
        C = b.new_context(viewport={'width': 1180, 'height': 820}, service_workers='block'); c = C.new_page(); watch(c, 'restore ' + label)
        c.goto(BASE); c.locator('[data-go=restore]').click()
        c.set_input_files('#file', path); c.fill('#rp', PASS)
        c.get_by_role('button', name='Restore').click()
        c.wait_for_selector('.sidebar, .today-page, #pass', timeout=30000)
        if c.locator('#pass').count():
            c.fill('#pass', PASS); c.get_by_role('button', name='Unlock').click(); c.wait_for_selector('.sidebar', timeout=20000)
        wait_until(lambda: c.evaluate(f"import('./js/vault.js').then(V => !!V.state.notes.get('{nid}'))"), 'restored notes', 20, c)
        assert c.evaluate(STROKES, pids[0]) >= 5, c.evaluate(STROKES, pids[0])
        assert c.evaluate(STROKES, pids[29]) == 1
        assert c.evaluate("import('./js/db.js').then(D => D.files.list()).then(l => l.length)") >= 30
        C.close()
        print(f'restore ({label} backup): notes and handwriting back')

    # Markdown export: a zip, made a piece at a time.
    a.goto(BASE + '#/settings'); a.wait_for_selector('[data-act=export-md]')
    with a.expect_download(timeout=120000) as dl:
        a.click('[data-act=export-md]')
    z = zipfile.ZipFile(io.BytesIO(open(dl.value.path(), 'rb').read()))
    names = z.namelist()
    assert any(n.endswith('Week.md') for n in names), names[:10]
    pngs = [n for n in names if n.endswith('.png') and 'Lecture' in n]
    assert len(pngs) == 30, len(pngs)
    assert z.read(pngs[0])[:4] == b'\x89PNG'
    assert 'Plan for the week' in z.read([n for n in names if n.endswith('Week.md')][0]).decode()
    assert z.testzip() is None
    print(f'Markdown export: {len(names)} files, 30 page pictures, zip checks out')

    # ---- 4. Each unlock asks for protected storage.
    asked = a.evaluate("window.__persistAsked")
    a.evaluate("import('./js/vault.js').then(V => setTimeout(() => V.lock(), 50))"); a.wait_for_selector('#pass', timeout=20000)
    a.fill('#pass', PASS); a.get_by_role('button', name='Unlock').click(); a.wait_for_selector('.sidebar', timeout=20000)
    a.wait_for_timeout(500)
    assert a.evaluate("window.__persistAsked") >= 1, 'asked after unlocking'
    print('unlock: asks the device to protect its storage', asked)
    b.close()
print('errors:', errors)
assert not errors
print('ok')
