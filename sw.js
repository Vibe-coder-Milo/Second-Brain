// Offline support. The app shell is cached so it opens without a connection;
// your notes live in encrypted on-device storage, not in this cache.
// Bump VERSION whenever app files change.
//
// Updates (since sb-v30.2): a new version downloads all its files fresh and
// then waits. It takes over only when the app says so (Update now, or at once
// while the app is locked), and the page reloads straight after, so an open
// app never runs old and new files side by side. Before, it took over at once
// and deleted the old files while the old app was still open (screens opened
// after "Later" loaded new code next to old), files could come from the
// browser's 10-minute copy, and background refreshes mixed newer files into
// the running version's cache.

const VERSION = 'sb-v30.7';
// The big libraries and AI models keep their own caches across app updates
// (downloading them again each time would be slow). When a file in
// vendor/tesseract, vendor/pdfjs, pdf-lib, vendor/models, vendor/ort or the
// transformers bundle changes, give its cache a new name here ('sb-ocr-2'):
// the old one is then deleted and the new files are fetched.
const OCR_CACHE = 'sb-ocr';
const AI_CACHE = 'sb-ai';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './css/notes.css',
  './fonts/atkinson-hyperlegible-latin-400-normal.woff2',
  './fonts/atkinson-hyperlegible-latin-700-normal.woff2',
  './fonts/caveat-latin-400-normal.woff2',
  './fonts/caveat-latin-700-normal.woff2',
  './fonts/fraunces-latin-400-normal.woff2',
  './fonts/fraunces-latin-700-normal.woff2',
  './fonts/jetbrains-mono-latin-400-normal.woff2',
  './fonts/jetbrains-mono-latin-700-normal.woff2',
  './fonts/nunito-latin-400-normal.woff2',
  './fonts/nunito-latin-700-normal.woff2',
  './fonts/overpass-latin-400-normal.woff2',
  './fonts/overpass-latin-500-normal.woff2',
  './fonts/overpass-latin-600-normal.woff2',
  './fonts/overpass-latin-700-normal.woff2',
  './fonts/spectral-latin-400-italic.woff2',
  './fonts/spectral-latin-400-normal.woff2',
  './fonts/spectral-latin-500-italic.woff2',
  './fonts/spectral-latin-500-normal.woff2',
  './fonts/eb-garamond-latin-400-normal.woff2',
  './fonts/eb-garamond-latin-700-normal.woff2',
  './fonts/inter-latin-400-normal.woff2',
  './fonts/inter-latin-700-normal.woff2',
  './fonts/kalam-latin-400-normal.woff2',
  './fonts/kalam-latin-700-normal.woff2',
  './fonts/lexend-latin-400-normal.woff2',
  './fonts/lexend-latin-700-normal.woff2',
  './fonts/lora-latin-400-normal.woff2',
  './fonts/lora-latin-700-normal.woff2',
  './fonts/merriweather-latin-400-normal.woff2',
  './fonts/merriweather-latin-700-normal.woff2',
  './fonts/patrick-hand-latin-400-normal.woff2',
  './fonts/playfair-display-latin-400-normal.woff2',
  './fonts/playfair-display-latin-700-normal.woff2',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './js/ai-worker.js',
  './js/ai.js',
  './js/app.js',
  './js/calcpick.js',
  './js/appupdate.js',
  './js/boarddraw.js',
  './js/claude.js',
  './js/connections.js',
  './js/covers.js',
  './js/coverart.js',
  './js/coverart2.js',
  './js/crypto.js',
  './js/bulkimport.js',
  './js/deviceunlock.js',
  './js/db.js',
  './js/doc.js',
  './js/editor/ink.js',
  './js/editor/pagestack.js',
  './js/editor/inkdraw.js',
  './js/editor/rich.js',
  './js/editor/toolbar.js',
  './js/editor/zoomstrip.js',
  './js/export.js',
  './js/focus.js',
  './js/graph.js',
  './js/handoff.js',
  './js/handwriting.js',
  './js/icons.js',
  './js/images.js',
  './js/inkcalc.js',
  './js/clipimages.js',
  './js/docread.js',
  './js/docpages.js',
  './js/docintake.js',
  './js/docsections.js',
  './js/pagedexport.js',
  './js/editor/pages.js',
  './js/counts.js',
  './js/markdown.js',
  './js/mapassist.js',
  './js/mapdata.js',
  './js/model.js',
  './js/minimap.js',
  './js/notework.js',
  './js/ocr.js',
  './js/organiser.js',
  './js/pdf.js',
  './js/pdfview.js',
  './js/recorder.js',
  './js/scan.js',
  './js/semantic.js',
  './js/stickers.js',
  './js/sync.js',
  './js/theme.js',
  './js/fonts.js',
  './js/resurface.js',
  './js/highlights.js',
  './js/ui.js',
  './js/util.js',
  './js/tablecalc.js',
  './js/templates.js',
  './js/vault.js',
  './js/views/ask.js',
  './js/views/board.js',
  './js/views/capture.js',
  './js/views/gate.js',
  './js/views/history.js',
  './js/views/inbox.js',
  './js/views/inknote.js',
  './js/views/labels.js',
  './js/views/map.js',
  './js/views/note.js',
  './js/views/notebooks.js',
  './js/views/importsheet.js',
  './js/views/notes.js',
  './js/views/organise.js',
  './js/views/recordings.js',
  './js/views/review.js',
  './js/views/scanner.js',
  './js/views/settings.js',
  './js/views/deleted.js',
  './js/views/highlights.js',
  './js/views/contents.js',
  './js/views/docsheet.js',
  './js/views/inkcontents.js',
  './js/views/split.js',
  './js/views/shell.js',
  './js/views/tableview.js',
  './js/views/tasks.js',
  './js/views/today.js',
  './js/views/notices.js',
  './js/editguard.js',
  './vendor/editor.bundle.js',
  './vendor/fflate.min.js',
  './vendor/force-graph.min.js',
  './vendor/freehand.js',
  './vendor/marked.esm.js',
  './vendor/purify.es.mjs',
];

// Versions before 30.2 only offered "Update now" once a new version had
// already taken over, so when one of them is running the new one takes over
// at once, the old way (just this once: their caches go when it does).
const beforeWaiting = (k) => { const m = /^sb-v(\d+)(?:\.(\d+))?$/.exec(k); return !!m && (Number(m[1]) < 30 || (Number(m[1]) === 30 && Number(m[2] || 0) < 2)); };

self.addEventListener('install', (e) => {
  // `reload`: from the server, never the browser's short-term copy.
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => caches.keys())
    .then((keys) => { if (keys.some(beforeWaiting)) self.skipWaiting(); }));
});

self.addEventListener('message', (e) => {
  if (e.data?.type === 'activate') self.skipWaiting(); // the app says: switch now
  if (e.data?.type === 'version') e.ports[0]?.postMessage(VERSION);
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== OCR_CACHE && k !== AI_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return; // never touch GitHub API calls

  // The OCR engine, PDF libraries and on-device AI models are large and rarely
  // change: cache them on first use, and keep them across app updates.
  const big = url.pathname.includes('/vendor/tesseract/') || url.pathname.includes('/vendor/pdfjs/') || url.pathname.endsWith('/vendor/pdf-lib.esm.min.js');
  // The transformers bundle too: in the version cache it was deleted at every
  // update, so the on-device AI didn't work offline until the next time online.
  const ai = url.pathname.includes('/vendor/models/') || url.pathname.includes('/vendor/ort/') || url.pathname.endsWith('/vendor/transformers.bundle.js');
  if (big || ai) {
    e.respondWith(caches.open(ai ? AI_CACHE : OCR_CACHE).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }

  // Everything else: this version's own copy. Anything not in it yet (a file
  // missing from SHELL) is fetched once and kept.
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const key = req.mode === 'navigate' ? './index.html' : req;
    const hit = await c.match(key, { ignoreSearch: req.mode === 'navigate' });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') c.put(key, res.clone());
    return res;
  }));
});
