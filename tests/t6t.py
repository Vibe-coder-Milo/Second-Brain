"""3 Dec 2026 (sb-v30): fixes from the whole-app review, and the safety work.
- A handwritten note or whiteboard can't be moved into a sealed notebook
  unless it's sealed (typed notes already couldn't).
- Auto-links don't mark notes as edited; a link you make does.
- Sealed things in Recently deleted are cleared after 30 days once sealed
  notes are opened (before, never while they stayed locked).
- Sealed notes leave no "where you were" behind; Markdown export leaves them out.
- The on-device AI's main file is kept offline across updates (sw.js).
- New passphrases: 14+ characters or four words.
- Recovery code: made in Settings, opens the notes from the unlock screen with
  a new passphrase (old one stops), and sets up a new device.
- Sync health: notices on Today for a GitHub token expiring within a week and
  for no sync in three days.
- One tap on a toolbar button or a menu item works with touch (it didn't in
  Safari's engine: run with SB_BROWSER=webkit to see it count)."""
from dbg import *
import sys, zipfile, io
OUT = 'shots5'
SEAL = 'quiet orchid ledger nine'

def steps(page):
    J = lambda js, arg=None: page.evaluate(js, arg)
    wide = page.viewport_size['width'] >= 900
    tag = 'ipad' if wide else 'phone'
    J(f"import('./js/vault.js').then(V => V.setupSealed('{SEAL}'))"); page.wait_for_timeout(300)

    # ---- Sealed notebooks only take sealed notes (handwritten note and whiteboard).
    ids = J("""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js');
      const nb = await V.saveNotebook({ ...M.newNotebook({ title: 'Private', region: 'career' }), sealed: true });
      const ink = await V.saveNote(M.newNote({ kind: 'ink', title: 'Plain ink', titleAuto: false, region: 'career', inbox: false, pages: [M.newPage({})] }));
      return [nb.id, ink.id]; })()""")
    page.goto(BASE + f'#/note/{ids[1]}'); page.wait_for_selector('.ink-page canvas.ink-main'); page.wait_for_timeout(500)
    page.locator('[data-act=more]').first.click(); page.wait_for_selector('.menu [data-i]')
    page.locator('.menu button', has_text='Move into a notebook').click(); page.wait_for_selector(f'[data-nb="{ids[0]}"]')
    page.locator(f'[data-nb="{ids[0]}"]').click(); page.wait_for_timeout(500)
    nbOf = J(f"import('./js/vault.js').then(V => V.state.notes.get('{ids[1]}').notebook)"); print('unsealed ink note moved into the sealed notebook?', nbOf)
    assert nbOf is None, 'an unsealed handwritten note stays out of a sealed notebook'
    assert 'Seal the note first' in J("document.getElementById('toast').textContent")
    assert J(f"import('./js/vault.js').then(V => V.moveBlocked({{ sealed: true }}, '{ids[0]}'))") is None, 'a sealed note may go in'

    # ---- Auto-links don't mark notes as edited; your own links do.
    t = J("""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js');
      const a = await V.saveNote(M.newNote({ title: 'Alpha', titleAuto: false, region: 'career', inbox: false }));
      const b = await V.saveNote(M.newNote({ title: 'Beta', titleAuto: false, region: 'career', inbox: false }));
      const c = await V.saveNote(M.newNote({ title: 'Gamma', titleAuto: false, region: 'career', inbox: false }));
      for (const n of [a, b, c]) await V.saveNote({ ...V.state.notes.get(n.id), updatedAt: 1000 }, { touch: false });
      await V.linkNotes(a.id, b.id, { auto: true });
      await V.linkNotes(c.id, b.id);
      const A = V.state.notes.get(a.id); const C = V.state.notes.get(c.id);
      return [A.links.includes(b.id), A.updatedAt, C.links.includes(b.id), C.updatedAt > 1000]; })()""")
    print('auto-link / own link:', t)
    assert t == [True, 1000, True, True]

    # ---- Sealed items in Recently deleted are cleared once sealed notes are opened.
    sid = J("""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js');
      const n = await V.saveNote({ ...M.newNote({ title: 'Old secret', titleAuto: false, region: 'career', inbox: false }), sealed: true });
      const real = Date.now; Date.now = () => real() - 31 * 864e5; try { await V.binNote(n.id); } finally { Date.now = real; }
      V.lockSealed(); await V.purgeBin();
      return n.id; })()""")
    still = J(f"import('./js/db.js').then(async D => !!(await D.records.get('{sid}')))"); print('sealed binned item kept while locked:', still)
    J(f"import('./js/vault.js').then(V => V.unlockSealed('{SEAL}'))"); page.wait_for_timeout(1500)
    gone = J(f"import('./js/db.js').then(async D => {{ const r = await D.records.get('{sid}'); return !r || r.deleted; }})"); print('cleared after opening sealed notes:', gone)
    assert gone, 'sealed items older than 30 days go once sealed notes are opened'

    # ---- Sealed notes leave no reading place behind; Markdown export leaves them out.
    ps = J("""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js');
      const body = { type: 'doc', content: Array.from({ length: 40 }, (_, i) => ({ type: 'paragraph', content: [{ type: 'text', text: 'Line ' + i }] })) };
      const s = await V.saveNote({ ...M.newNote({ title: 'Sealed diary', titleAuto: false, region: 'career', inbox: false, doc: body }), sealed: true });
      const o = await V.saveNote(M.newNote({ title: 'Open diary', titleAuto: false, region: 'career', inbox: false, doc: body }));
      return [s.id, o.id]; })()""")
    for nid in ps:
        page.goto(BASE + f'#/note/{nid}'); page.wait_for_selector('#n-rich .rich p'); page.wait_for_timeout(500)
        J("window.scrollTo(0, 600)"); page.wait_for_timeout(700)
        page.goto(BASE + '#/today'); page.wait_for_timeout(300)
    places = J("Object.keys(JSON.parse(localStorage.getItem('sb-note-place') || '{}'))"); print('places kept for:', [p in places for p in ps])
    assert ps[0] not in places, 'no place kept for a sealed note'
    with page.expect_download(timeout=60000) as dl:
        J("import('./js/export.js').then(E => E.exportAllMarkdown())")
    names = zipfile.ZipFile(io.BytesIO(open(dl.value.path(), 'rb').read())).namelist()
    print('export has sealed / open diary:', any('Sealed diary' in x for x in names), any('Open diary' in x for x in names))
    assert not any('Sealed diary' in x for x in names) and any('Open diary' in x for x in names)

    # ---- The on-device AI's main file is kept across updates (offline).
    sw = J("fetch('sw.js', { cache: 'no-store' }).then(r => r.text())")
    assert "endsWith('/vendor/transformers.bundle.js')" in sw and "'./icons/icon-512.png'" in sw

    # ---- New passphrases are longer.
    st = J("import('./js/crypto.js').then(C => ['shortpass12', 'abcdefghijklmn', 'harbour lights fold four'].map(p => C.passphraseStrength(p).ok))")
    print('passphrase strength:', st); assert st == [False, True, True]

    # ---- One tap on toolbar buttons and on a menu item (touch).
    nid = J("""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js');
      return (await V.saveNote(M.newNote({ kind: 'note', title: 'Taps', titleAuto: false, region: 'career', inbox: false, doc: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello world' }] }] } }))).id; })()""")
    page.goto(BASE + f'#/note/{nid}'); page.wait_for_selector('#n-rich .ProseMirror'); page.wait_for_timeout(400)
    ED = "document.querySelector('#n-rich .ProseMirror').editor"
    page.locator('#n-rich .rich p').first.tap(); page.wait_for_timeout(400)
    J(f"{ED}.chain().focus().setTextSelection({{ from: 1, to: 6 }}).run()"); page.wait_for_timeout(200)
    page.locator('[data-act=bold]').first.tap(); page.wait_for_timeout(300)
    assert J(f"{ED}.isActive('bold')"), 'one tap on Bold'
    page.locator('[data-act=style]').first.tap(); page.wait_for_selector('.popover [data-style=heading]')
    page.locator('.popover [data-style=heading]').tap(); page.wait_for_timeout(400)
    assert J(f"{ED}.isActive('heading', {{ level: 2 }})"), 'one tap on a Style menu item'

    # ---- Recovery code: make it in Settings.
    page.goto(BASE + '#/settings'); page.wait_for_selector('[data-act=recovery]')
    page.locator('[data-act=recovery]').scroll_into_view_if_needed()
    page.locator('[data-act=recovery]').click(); page.wait_for_selector('#ps-p')
    page.fill('#ps-p', PASS); page.locator('.sheet form [type=submit]').click()
    page.wait_for_selector('.rc-code'); code = page.locator('.rc-code').inner_text().strip()
    print('recovery code:', code[:4] + '…', len(code)); assert len(code.replace('-', '')) == 26
    page.screenshot(path=f'{OUT}/t-recovery-{tag}.png')
    page.locator('[data-rc=done]').click(); page.wait_for_timeout(300)
    keyring = J("import('./js/vault.js').then(V => V.state.keyring)")
    assert keyring.get('recovery'), 'the keyring holds the recovery copy'

    # A new device set up with the code (no passphrase), in a fresh browser profile.
    other = page.context.browser.new_context(viewport=page.viewport_size)
    p2 = other.new_page(); p2.goto(BASE); p2.wait_for_timeout(1500)
    r2 = p2.evaluate("""async ([kr, code]) => { const V = await import('./js/vault.js'); await V.init();
      try { await V.adoptKeyringWithCode(kr, 'nonsense-code', 'another fine long passphrase'); return 'opened with a wrong code'; } catch (e) { if (e.code !== 'WRONG_CODE') return 'wrong error ' + e.message; }
      await V.adoptKeyringWithCode(kr, code.toLowerCase().replace(/-/g, ' '), 'another fine long passphrase'); return V.state.status; }""", [keyring, code])
    print('new device with the code:', r2); assert r2 == 'unlocked'
    other.close()

    # Forgot the passphrase on this device: the code and a new passphrase unlock it.
    page.goto(BASE + '#/today'); page.wait_for_timeout(300)
    page.reload(); page.wait_for_selector('#forgot')
    page.locator('#forgot').click(); page.wait_for_selector('#rc-code')
    page.fill('#rc-code', 'WRONG-CODE'); page.fill('#rc-p1', 'a completely new passphrase'); page.fill('#rc-p2', 'a completely new passphrase')
    page.locator('#unlock [type=submit]').click(); page.wait_for_timeout(2500)
    assert 'doesn’t match' in page.locator('#err').inner_text()
    page.fill('#rc-code', code.lower())
    page.locator('#unlock [type=submit]').click(); page.wait_for_selector('.today-page', timeout=20000)
    page.screenshot(path=f'{OUT}/t-recovered-{tag}.png')
    print('unlocked with the recovery code')
    page.reload(); page.wait_for_selector('#pass')
    page.fill('#pass', PASS); page.keyboard.press('Enter'); page.wait_for_timeout(2500)
    assert 'doesn’t match' in page.locator('#err').inner_text(), 'the old passphrase no longer opens'
    page.fill('#pass', 'a completely new passphrase'); page.keyboard.press('Enter'); page.wait_for_selector('.today-page', timeout=20000)
    print('the new passphrase opens')

    # ---- Sync health on Today: the token expiring, and no sync for days.
    J("""(async () => { const V = await import('./js/vault.js');
      const soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
      V.state.sync.lastSyncAt = Date.now() - 5 * 864e5;
      await V.updateDevice({ sync: { owner: 'me', repo: 'second-brain-data', branch: 'main', token: 'test-token', expires: soon } }); })()""")
    page.goto(BASE + '#/settings'); page.wait_for_timeout(200); page.goto(BASE + '#/today'); page.wait_for_selector('#t-notices .notice')
    kinds = J("[...document.querySelectorAll('#t-notices .notice')].map(n => [n.dataset.kind, n.textContent.trim().slice(0, 60)])"); print('notices:', kinds)
    assert [k for k, _ in kinds] == ['token', 'stale'] and 'expires' in kinds[0][1]
    page.locator('#t-notices').screenshot(path=f'{OUT}/t-notices-{tag}.png')
    print('OK')

if __name__ == '__main__':
    mob = len(sys.argv) > 1 and sys.argv[1] == 'phone'
    run(steps, vp=(390, 844) if mob else (1180, 820), mob=mob)
