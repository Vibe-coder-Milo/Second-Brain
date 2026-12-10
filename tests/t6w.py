"""App updates never mix versions (sb-v30.2). A copy of the app is served on
its own port so the test can put out "new versions" while the app is open.
1. A device on 30.1 (the old way of updating) still gets 30.2: the bar comes
   up, Update now switches.
2. From 30.2 on, a new version downloads and waits: the open app keeps running
   its own version with its own files (Later keeps it so; a screen opened
   afterwards still works), and Settings shows the version that's running.
3. Locked, it switches by itself; then the old version's files are gone."""
import os, re, shutil, subprocess, tempfile, time
from playwright.sync_api import sync_playwright, expect
SP = os.path.dirname(os.path.abspath(__file__)); APP = os.path.dirname(SP); OUT = os.path.join(SP, 'shots5')
PASS = 'harbour lights fold four'; PORT = 8767; BASE = f'http://127.0.0.1:{PORT}/'
errors = []

# A copy of the app made of links to the real files, except sw.js and
# js/appupdate.js, which the test swaps.
tmp = tempfile.mkdtemp(prefix='sb-upd-')
for name in os.listdir(APP):
    if name in ('sw.js', 'js', 'tests', '.git'): continue
    os.symlink(os.path.join(APP, name), os.path.join(tmp, name))
os.mkdir(os.path.join(tmp, 'js'))
for name in os.listdir(os.path.join(APP, 'js')):
    if name != 'appupdate.js': os.symlink(os.path.join(APP, 'js', name), os.path.join(tmp, 'js', name))
def git_show(path): return subprocess.run(['git', '-C', APP, 'show', f'4d65ba1:{path}'], capture_output=True, text=True, check=True).stdout
def put(path, text):
    with open(os.path.join(tmp, path), 'w') as f: f.write(text)
NEW_SW = open(os.path.join(APP, 'sw.js')).read()
NEW_UPD = open(os.path.join(APP, 'js', 'appupdate.js')).read()
OUR = re.search(r"VERSION = 'sb-v([\d.]+)'", NEW_SW).group(1)
put('sw.js', git_show('sw.js')); put('js/appupdate.js', git_show('js/appupdate.js'))  # version 30.1
server = subprocess.Popen(['python3', os.path.join(SP, 'serve.py'), tmp, str(PORT)])
time.sleep(1)

def wait_until(page, js, what, timeout=30):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            if page.evaluate(js): return
        except Exception: pass  # the page is reloading
        page.wait_for_timeout(500)
    try: state = page.evaluate(PROBE)
    except Exception as e: state = str(e)[:100]
    raise AssertionError(f'timed out: {what} (state: {state})')
PROBE = "Promise.all([navigator.serviceWorker.getRegistration().then(r => [r.installing?.state, r.waiting?.state, r.active?.state]), !!navigator.serviceWorker.controller, caches.keys(), import('./js/vault.js').then(V => V.state.status)])"
UNLOCKED = "import('./js/vault.js').then(V => V.state.status === 'unlocked')"
CACHES = "caches.keys().then(k => k.filter(x => x.startsWith('sb-v')).sort())"
VERSION = "import('./js/appupdate.js').then(U => U.appVersion())"
UPDATE = "navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => true, () => true)"

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 1180, 'height': 820})
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(f'PAGEERROR {e}'))
        page.goto(BASE); page.get_by_text('Start a new second brain').click()
        page.fill('#p1', PASS); page.fill('#p2', PASS); page.check('#ack')
        page.get_by_role('button', name='Create my second brain').click(); page.wait_for_selector('.today-page', timeout=20000)
        wait_until(page, "navigator.serviceWorker.getRegistration().then(r => !!r?.active)", '30.1 installed')
        page.reload(); page.fill('#pass', PASS); page.get_by_role('button', name='Unlock').click(); page.wait_for_selector('.today-page', timeout=20000)
        assert page.evaluate('!!navigator.serviceWorker.controller') and page.evaluate(CACHES) == ['sb-v30.1']

        # 1. Version 30.2 comes out while 30.1 is open.
        put('sw.js', NEW_SW); put('js/appupdate.js', NEW_UPD)
        page.evaluate(UPDATE)
        expect(page.locator('#update-bar')).to_be_visible(timeout=20000)
        print('30.1 shows the bar for', OUR)
        page.locator('#update-bar [data-up=now]').click()
        page.wait_for_selector('#pass', timeout=20000)
        page.fill('#pass', PASS); page.get_by_role('button', name='Unlock').click(); page.wait_for_selector('.today-page', timeout=20000)
        assert page.evaluate(VERSION) == f'Version {OUR}', page.evaluate(VERSION)
        assert page.evaluate(CACHES) == [f'sb-v{OUR}']

        # 2. Then version 99.1 comes out: downloaded, waiting, nothing mixed.
        put('sw.js', NEW_SW.replace(f"VERSION = 'sb-v{OUR}'", "VERSION = 'sb-v99.1'"))
        page.evaluate(UPDATE)
        expect(page.locator('#update-bar')).to_be_visible(timeout=20000)
        assert page.evaluate("navigator.serviceWorker.getRegistration().then(r => !!r.waiting)"), 'the new version waits'
        assert page.evaluate(CACHES) == [f'sb-v{OUR}', 'sb-v99.1'], 'the running version keeps its files'
        page.screenshot(path=f'{OUT}/w-bar.png')
        page.locator('#update-bar [data-up=later]').click()
        page.goto(BASE + '#/settings'); page.wait_for_selector('#s-version')
        expect(page.locator('#s-version')).to_have_text(f'Version {OUR}', timeout=5000)
        page.goto(BASE + '#/map'); page.wait_for_timeout(1500)
        page.goto(BASE + '#/notebooks'); page.wait_for_timeout(800)
        assert not errors, errors
        print('Later: still on', OUR, 'with its own files; screens open fine')

        # 3. Locked: switches by itself.
        page.evaluate("import('./js/vault.js').then(V => V.lock())")
        # (Usually within seconds; when Chromium leaves it waiting, the page
        # reloads after 8 s, which lets it take over. Up to 90 s here.)
        wait_until(page, "navigator.serviceWorker.controller && caches.keys().then(k => !k.includes('sb-v" + OUR + "'))", 'switched while locked', 90)
        # The page reloads into the new version after the switch: wait until it
        # has stopped reloading (3 s with no new page) before typing.
        navs = []
        page.on('framenavigated', lambda f: f == page.main_frame and navs.append(time.time()))
        t0 = time.time()
        while time.time() - t0 < 30 and time.time() - max(navs or [t0]) < 3: page.wait_for_timeout(250)
        page.wait_for_selector('#pass', timeout=20000)
        page.fill('#pass', PASS); page.get_by_role('button', name='Unlock').click()
        # (Unlocking reopens the last screen used, here Notebooks.)
        wait_until(page, UNLOCKED, 'unlocked in 99.1', 20)
        assert page.evaluate(VERSION) == 'Version 99.1', page.evaluate(VERSION)
        assert page.evaluate(CACHES) == ['sb-v99.1']
        print('locked: switched to 99.1')
        b.close()
finally:
    server.kill()
    shutil.rmtree(tmp, ignore_errors=True)
print('errors:', errors)
assert not errors
print('ok')
