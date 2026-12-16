"""4 Dec 2026 (sb-v30.1): layout checks from the UI review.
- Today, Tasks, Notebooks, Inbox and Settings start their title at the same
  left edge (they used three page widths, so the title jumped).
- A typed note's two toolbar rows line up with each other and with the text,
  and a row too long for the screen fades instead of looking cut off.
- The note's name is bigger than a Title line inside it.
- Checklist words start where bulleted-list words start.
- Side menu names all start at one line.
- The token date box is rounded like the other boxes."""
from dbg import *
import sys
OUT = 'shots5'

def steps(page):
    J = lambda js, arg=None: page.evaluate(js, arg)
    wide = page.viewport_size['width'] >= 900
    tag = 'ipad' if wide else 'phone'
    ids = J("""(async () => { const V = await import('./js/vault.js'); const M = await import('./js/model.js');
      const P = (t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] });
      const nb = await V.saveNotebook(M.newNotebook({ title: 'Work', region: 'career' }));
      const n = await V.saveNote(M.newNote({ title: 'Layout note', titleAuto: false, region: 'career', inbox: false,
        doc: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'A title line' }] },
          { type: 'bulletList', content: [{ type: 'listItem', content: [P('A bullet')] }] },
          { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: false }, content: [P('A task')] }] }] } }));
      return { nb: nb.id, n: n.id }; })()""")

    lefts = {}
    for name, route in [('today', '#/today'), ('tasks', '#/tasks'), ('notebooks', '#/notebooks'), ('inbox', '#/inbox'), ('settings', '#/settings')]:
        page.goto(BASE + route); page.wait_for_selector('.page-title'); page.wait_for_timeout(300)
        lefts[name] = round(J("document.querySelector('.page-title').getBoundingClientRect().left"))
    print('title left edges:', lefts)
    assert max(lefts.values()) - min(lefts.values()) <= 1, 'every screen starts at the same left edge'

    page.goto(BASE + f"#/note/{ids['n']}"); page.wait_for_selector('#n-tools .tool'); page.wait_for_timeout(600)
    if page.viewport_size['width'] < 700:  # phones show the second row while editing (v30.5)
        page.locator('#n-edit').click(); page.wait_for_selector('#n-fprops .tool'); page.wait_for_timeout(400)
    g = J("""(() => { const r = (s) => document.querySelector(s).getBoundingClientRect();
      const tools = r('#n-tools'), props = r('#n-fprops'), text = r('#n-rich .ProseMirror'), top = r('.note-top');
      const p = document.querySelector('#n-fprops');
      const lastBtn = [...p.querySelectorAll('button')].pop().getBoundingClientRect();
      return { tools: [tools.left, tools.right], props: [props.left, props.right], text: [text.left, text.right], top: [top.left, top.right],
        scrolls: p.scrollWidth > p.clientWidth + 1, fades: p.classList.contains('fade-r'), lastInside: lastBtn.right <= props.right + 1 }; })()""")
    print('note bars:', g)
    for k in ('tools', 'props', 'top'):
        assert abs(g[k][0] - g['text'][0]) <= 2 and abs(g[k][1] - g['text'][1]) <= 2, f'{k} lines up with the text'
    assert g['lastInside'] or g['fades'], 'the second row is never just cut off'
    sizes = J("[parseFloat(getComputedStyle(document.querySelector('#n-head .note-title, .note-title')).fontSize), parseFloat(getComputedStyle(document.querySelector('#n-rich .rich h1')).fontSize)]")
    print('note name / Title line:', sizes); assert sizes[0] >= sizes[1] + 3
    xs = J("""(() => { const at = (s) => { const r = document.createRange(); const n = document.querySelector(s).firstChild; r.setStart(n, 0); r.setEnd(n, 1); return r.getBoundingClientRect().left; };
      return [at('#n-rich li:not([data-type]) p'), at("#n-rich li[data-checked] > div > p")]; })()""")
    print('bullet / checklist words start at:', xs); assert abs(xs[0] - xs[1]) <= 2
    page.screenshot(path=f'{OUT}/u-note-{tag}.png')

    if wide:
        names = J("[...document.querySelectorAll('.side-nav > .side-link')].map(a => { const r = document.createRange(); const t = [...a.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()) || a.querySelector('.grow')?.firstChild; if (!t) return null; r.selectNodeContents(t); return Math.round(r.getBoundingClientRect().left); }).filter(Boolean)")
        print('menu names start at:', sorted(set(names))); assert max(names) - min(names) <= 1

    page.goto(BASE + '#/settings'); page.wait_for_selector('#s-expires')
    rad = J("parseFloat(getComputedStyle(document.querySelector('#s-expires')).borderTopLeftRadius)"); print('date box corner:', rad)
    assert rad >= 10
    print('OK')

if __name__ == '__main__':
    mob = len(sys.argv) > 1 and sys.argv[1] == 'phone'
    run(steps, vp=(390, 844) if mob else (1180, 820), mob=mob)
