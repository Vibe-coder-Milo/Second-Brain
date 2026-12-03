import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('SB_BASE', 'http://127.0.0.1:8765/'); PASS = 'harbour lights fold four'
def run(steps, vp=(390,844), mob=True):
    with sync_playwright() as p:
        # SB_BROWSER=webkit runs the same test in Safari's engine (WebKit), the
        # one the iPad and iPhone use; the default is Chromium.
        webkit = os.environ.get('SB_BROWSER') == 'webkit'
        b = (p.webkit if webkit else p.chromium).launch()
        extra = {} if webkit else {'permissions': ['clipboard-read', 'clipboard-write']}
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, device_scale_factor=2, is_mobile=mob, has_touch=True, service_workers='block', **extra)
        page = ctx.new_page()
        page.on('console', lambda m: m.type in ('error','warning') and print('CONSOLE', m.type, m.text))
        page.on('pageerror', lambda e: print('PAGEERROR', e, (e.stack or '')[:600]))
        page.goto(BASE)
        page.get_by_text('Start a new second brain').click()
        page.fill('#p1', PASS); page.fill('#p2', PASS); page.check('#ack')
        page.get_by_role('button', name='Create my second brain').click()
        page.wait_for_selector('.today-page', timeout=20000)
        steps(page)
        b.close()


# How many pixels on page 1 of a PDF pass `test(r, g, b)` (0-255). Read in
# Python with pypdfium2 when it's installed: the headless Linux WebKit draws
# pictures inside PDFs blank in the page (text PDFs are fine; see
# tests/README.md), so checking in the page would fail for the test's sake.
# Otherwise drawn in the page with the app's own pdf.js. `js_test` is the same
# test as a JavaScript expression over r, g, b.
def pdf_pixels(page, data, test, js_test):
    try:
        import pypdfium2 as pdfium
        img = pdfium.PdfDocument(data)[0].render(scale=1.5).to_pil().convert('RGB')
        return sum(1 for r, g, b in img.getdata() if test(r, g, b))
    except ImportError:
        import base64
        return page.evaluate("""async ([b64, src]) => { const t = new Function('r', 'g', 'b', 'return ' + src); const P = await import('./js/pdf.js');
          const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); const { doc } = await P.openPdf(bytes);
          const pg = await doc.getPage(1); const vp = pg.getViewport({ scale: 1.5 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
          await pg.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: vp }).promise; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          let n = 0; for (let i = 0; i < d.length; i += 4) if (t(d[i], d[i + 1], d[i + 2])) n++; return n; }""", [base64.b64encode(data).decode(), js_test])
