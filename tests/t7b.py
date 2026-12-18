"""Version 30.6: button names (tooltips) at the top of every screen.
1. Every button near the top of each screen (Today, All notes, a typed note
   while reading and editing, a handwritten note, a whiteboard, Notebooks,
   Map, Tasks) has words or a name; icon buttons get a short name.
2. iPad with a mouse: resting on a button shows its name after a moment, with
   the keyboard shortcut where there is one (Bold, Undo, Search) and a second
   line only for the few tools that need it (Copy formatting); a button whose
   words already say it shows nothing; moving away or to another screen puts
   it away; sliding along a row shows the next name at once.
3. Phone: press and hold shows the name and doesn't press the button.
Run: python3 t7b.py [phone|ipad]"""
import sys
from dbg import *

AUDIT = r"""() => {
  const bad = [];
  for (const b of document.querySelectorAll('#main button, #main a[href], #main label.icon-btn, #main [role=button]')) {
    const r = b.getBoundingClientRect();
    if (!r.width || !r.height || r.top > 200 || r.bottom < 0 || b.closest('[hidden], .tip')) continue;
    const words = (b.innerText || '').trim();
    const name = b.getAttribute('aria-label') || b.dataset.tip || '';
    if (!words && !name) bad.push(b.outerHTML.slice(0, 120));
    if (name.length > 40 && !b.dataset.tip) bad.push('long name: ' + name);
  }
  return bad;
}"""

def steps(page):
    J = lambda js, arg=None: page.evaluate(js, arg)
    wide = page.viewport_size['width'] >= 900
    J("import('./js/vault.js').then(V => V.updateDevice({ organise: false }))")
    ids = J(r"""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js'); const R = await import('./js/editor/rich.js');
      const doc = R.mdToDoc('Some words here.');
      const t = (await V.saveNote(M.newNote({ title: 'Typed', titleAuto: false, doc, body: R.markdownOf(doc), inbox: false }))).id;
      const b = (await V.saveNote(M.newNote({ kind: 'board', title: 'Board', titleAuto: false, inbox: false }))).id;
      return { t, b }; })()""")
    ink = J(r"""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js');
      return (await V.saveNote(M.newNote({ kind: 'ink', title: 'Handwritten', titleAuto: false, inbox: false, pages: [{ id: 'p' + Date.now() }] }))).id; })()""")

    # 1. Every button at the top has a name.
    for name, h in [('today', '#/today'), ('notes', '#/notes'), ('note', '#/note/' + ids['t']), ('editing', None), ('ink', '#/note/' + ink),
                    ('board', '#/note/' + ids['b']), ('notebooks', '#/notebooks'), ('map', '#/map'), ('tasks', '#/tasks')]:
        if h: page.goto(BASE + h); page.wait_for_timeout(1800)
        else: page.locator('#n-rich .ProseMirror p').first.click(); page.wait_for_timeout(600)
        bad = J(AUDIT); print(name, 'unnamed:', bad)
        assert not bad, (name, bad)
    print('every top button has a name')

    tip = lambda: J("document.querySelector('.tip')?.innerText.replace(/\\s+/g, ' ').trim() || ''")
    if wide:
        # 2. Hover with a mouse.
        mod = 'Ctrl+' if J("!/Mac|iPhone|iPad/.test(navigator.platform)") else '⌘'
        page.goto(BASE + '#/note/' + ids['t']); page.wait_for_timeout(1500)
        def hover(sel, wait=650):
            page.mouse.move(5, 700); page.wait_for_timeout(700)
            page.hover(sel); page.wait_for_timeout(wait); return tip()
        assert hover('.note-top [data-act=link]', 200) == '', 'not straight away'
        page.wait_for_timeout(500); assert tip() == 'Link a note', tip()
        assert hover('.note-top [data-act=more]') == 'More'
        assert hover('.note-top [data-act=pages]') == '', 'Pages already says it'
        b = hover('#n-tools [data-act=bold]'); print('bold:', b); assert b.startswith('Bold') and b.endswith('B') and mod.strip('+') in b, b
        p = hover('#n-fprops [data-act=paint]'); print('paint:', p); assert p.startswith('Copy formatting') and 'Double-tap' in p, p
        assert J("!!document.querySelector('.tip .tip-hint')") and J("!!document.querySelector('#n-tools [data-act=bold]') && !document.querySelector('#n-tools [data-act=bold]').title"), 'no plain browser tooltip as well'
        page.hover('#n-tools [data-act=italic]'); page.wait_for_timeout(120); assert tip().startswith('Italic'), 'the next one at once: ' + tip()
        page.mouse.move(5, 700); page.wait_for_timeout(200); assert tip() == '', 'moving away puts it away'
        u = hover('#n-tools [data-act=undo]'); assert u.startswith('Undo'), u
        page.locator('#n-tools [data-act=bold]').click(); page.wait_for_timeout(100); assert tip() == '', 'a click puts it away'
        page.goto(BASE + '#/note/' + ids['b']); page.wait_for_timeout(1500)
        assert hover('.bd-zoom [data-act=zoom-fit]') == 'Zoom to fit'
        s = hover('.bd-tools [data-tool=sticky]'); assert s.startswith('Sticky note') and s.endswith('S'), s
        page.goto(BASE + '#/today'); page.wait_for_timeout(1000)
        s = hover('.today-head a.icon-btn'); assert s.startswith('Search') and s.endswith('K'), s
        page.goto(BASE + '#/notes'); page.wait_for_timeout(400); assert tip() == '', 'another screen puts it away'
        print('hover OK')
    else:
        # 3. Press and hold on the phone: the whiteboard's back arrow.
        page.goto(BASE + '#/note/' + ids['b']); page.wait_for_timeout(1500)
        bb = page.locator('.bd-top [data-act=back]').bounding_box()
        cdp = page.context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': bb['x'] + bb['width'] / 2, 'y': bb['y'] + bb['height'] / 2}]}); page.wait_for_timeout(650)
        t = tip(); print('held:', t)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); page.wait_for_timeout(400)
        assert t == 'Back', t
        assert '#/note/' in page.url, 'holding did not go back'
        print('press and hold OK')
    print('OK')

if __name__ == '__main__':
    mob = len(sys.argv) > 1 and sys.argv[1] == 'phone'
    run(steps, vp=(390, 844) if mob else (1180, 820), mob=mob)
