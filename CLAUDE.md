# Second brain: notes for Claude

A private, encrypted "second brain" web app (PWA) that the owner uses every
day, mostly on an iPad with Apple Pencil, also on iPhone and a computer.
Typed notes, handwritten notes (Notability-style), whiteboards, notebooks with
covers, a map of how notes connect (Obsidian-style), on-device AI, and sync
through a private GitHub repo. Everything is encrypted on the device.

- Live app: https://vibe-coder-milo.github.io/Second-Brain/ (GitHub Pages)
- This repo (public, app code only): github.com/Vibe-coder-Milo/Second-Brain.
  Pushing to `main` redeploys Pages in about a minute; check with
  `gh run list --repo Vibe-coder-Milo/Second-Brain --limit 1`.
- The owner's notes live in their devices' storage and, encrypted, in a
  separate private repo (`second-brain-data`). Never in this repo.
- `README.md` is the user guide (setup, every feature). Keep it current when
  features change.
- Starting a new round of work (for example version 2.0)? Read
  `docs/HANDOFF.md`: where things stand, open items, and candidate features.

## Working with the owner

- Not a developer. Explain in plain words, short, outcome first; no jargon
  ("the map now opens twice as fast", not "lazy-loaded force-graph").
  Screenshots of the result help. Bullet lists are fine when there are several
  items.
- Wants the least effort from them: things should work by themselves
  (the organiser files notes, the map assistant links them).
- Expects changes to go live: after tests pass, commit, push to `main`, bump
  the service worker version, and say so ("tap the update bar when it
  appears").
- **iPad check list (owner's request, 3 Dec 2026):** with every release, end
  the message with a short "please check on the iPad" list (2 minutes, plain
  steps, what to look for) covering what changed and anything only a real
  iPad can confirm. Note in the log below what the owner confirmed.
- **Docs to keep up to date (owner's standing request, 12 Nov 2026):** the
  product spec (requirements, problem statements, architecture diagrams) lives
  in `docs/spec/Second Brain - Spec vN.md` with SVG diagrams. On every release:
  copy it to the new version's name, add a version-history row, update
  statuses and tests, build the PDF (`python3 docs/spec/build_pdf.py
  "<md>"`), and upload the .md and .pdf to the owner's Google Drive folder
  **Personal / AI / Second Brain** (Google Drive connector), named by version.
  The repo is public: no personal details in the spec.
- Security rule, in their words: "security is key, what i upload should only
  be available to myself".
  - Never ask for, read or handle their GitHub token. It's pasted only into the
    app, which stores it encrypted.
  - Sealed notes are never shared with Claude and never sent anywhere.
  - Never add third-party requests, analytics or CDNs.

## Non-negotiables (privacy and security)

- Everything stored or synced is AES-256-GCM encrypted (`js/crypto.js`).
  - A random data key is wrapped by the passphrase (PBKDF2-SHA256, 600k
    iterations). There is no reset.
  - The data key is created non-extractable.
  - Sealed notes use a second key and passphrase.
- Records are bound to their id (AES-GCM additional data).
- The CSP in `index.html` allows only `'self'` plus `api.github.com`
  (`script-src 'self' 'wasm-unsafe-eval'`). Fonts, libraries and AI models are
  bundled in `vendor/` and `fonts/`. Keep it that way.
- All AI runs on the device, in a worker (`js/ai-worker.js`):
  - MiniLM: search by meaning and related notes.
  - Handwriting reading.
  - Whisper-tiny: transcription.
  - Tesseract: OCR of images.
- "Ask Claude" is copy/paste only. The app builds a prompt; the owner pastes it
  into a Claude chat and imports the reply; every change is reviewed. Sealed
  notes are excluded. There is no API key.
- Touch ID / Face ID unlock (`js/deviceunlock.js`) is optional and per
  device.
  - A WebAuthn passkey's PRF secret (HKDF, then AES-GCM) wraps a copy of the
    data key, kept only in that device's `meta` store: never synced, never in
    backups.
  - The passphrase is required every 30 days, and always for sealed notes.
  - The device passcode can stand in for biometrics; that's a WebAuthn
    limitation, so tell the owner.

## Tech and conventions

- Plain HTML/CSS/JS ES modules. No build step, no npm at runtime. Vendor
  bundles live in `vendor/`:
  - editor: Tiptap;
  - PDF: pdf.js (`pdfjs/`) and pdf-lib;
  - zip and gzip: fflate;
  - map: force-graph;
  - ink: perfect-freehand (`freehand.js`);
  - markdown: marked and DOMPurify;
  - models: transformers and onnxruntime (`ort/`) with the model files;
  - OCR: tesseract.
- **Service worker** (`sw.js`):
  - Bump `VERSION` (`sb-vN`; currently `sb-v30.7`; `appupdate.newerFirst` sorts 29.10 after 29.9; small follow-ups can be `.1`, `.2` as the owner asked) on every release.
  - Add every new JS/CSS file to `SHELL`, or it won't work offline.
  - The app shows an update bar (`js/appupdate.js`). Since `sb-v30.2` a new
    version installs fresh (`cache: 'reload'`), then WAITS: Update now (or the
    lock screen) posts `{type:'activate'}` and the page reloads on
    `controllerchange`. No background refresh into the version cache. Devices
    on 30.1 or older take over the old way once (`beforeWaiting`). Chromium
    sometimes leaves the new version waiting however often it's asked; a page
    load lets it take over, so after 8 s `stuck()` reloads (twice per session
    at most; at the lock screen only with nothing typed). `t6w`.
- **Views:** `js/views/*.js` export `mount(main, params, ctx)`, returning
  `{ update(params), onEvent(evt), destroy() }`. Hash routes are in `js/app.js`:
  `#/today`, `#/map`, `#/inbox`, `#/notes`, `#/note/:id`, `#/notebooks`,
  `#/notebook/:id`, `#/tasks`, `#/labels`, `#/ask`, `#/review`, `#/settings`,
  `#/deleted` (Recently deleted), `#/highlights` (`?note=` / `?notebook=`),
  `#/note/:id?beside=:id2` (side by side; routed to `views/split.js`).
- **HTML:** use the `html` tagged template from `js/util.js` (escapes) and
  `raw()` for trusted HTML. Common helpers:
  - `toast()` and `$()` from `js/util.js`;
  - `openSheet()`, `popover()`, `menuSheet()`, `confirmSheet()` and
    `passphraseSheet()` from `js/ui.js`.
  - Don't use `alert`, `confirm` or `prompt`.
  - **Button names (tooltips)** (`tooltips(root)` in `ui.js`, since
    `sb-v30.6`): every icon button has a short `aria-label` (1 to 3 words,
    sentence case, no full stop: "Link a note", "Hide sidebar", "More"). The
    bubble shows `data-tip` or the label, the shortcut from `data-keys`
    ("mod+shift+z": ⇧⌘Z on Apple, Ctrl+Shift+Z elsewhere; only shortcuts
    that work there) and a quieter second line from `data-hint` (only for
    tools whose name doesn't say it: Copy formatting, Move, Lasso, Laser
    pointer, Shapes, Writing window). Hover with a mouse (500 ms; the next one
    at once along a row), press and hold on touch (450 ms; the press isn't a
    tap). A button whose words already say it shows nothing; no `title`
    (one bubble everywhere). Call `tooltips()` on each top bar and toolbar
    root; names are read when shown, so redrawn buttons need nothing. `t7b`.
  - Errors shown to the owner go through `plainError(e, fallback)`
    (`util.js`): out of space gets `OUT_OF_SPACE` (how to free some, changes
    save when you carry on), stopped/offline/permission get plain lines, and
    any technical message (error names, "undefined", "Cannot read") becomes
    the fallback. Never toast `e.message` as it is. `sync.js` keeps its own
    `explainError`.
  - Previews of a note's words use `snippet()` (`util.js`): no list marks,
    checkboxes, `==`, table rules or link brackets; `📅 2026-12-16` shows as
    `📅 16 Dec`.
- **Events:** `vault.emit({ type })` with types `note`, `delete`, `remote`,
  `sealed`, `config`, `sync`, `unlock`, `device`, `notebook`, `page`, `ocr`.
  `vault.rev` goes up on every emit, which is useful as a cache key.
- **Styles:**
  - `css/app.css` holds the shell and theme tokens (`--ink`, `--muted`,
    `--surface`, `--field`, `--line`, ...); light and dark come from
    `js/theme.js` (`data-theme`).
  - `css/notes.css` holds the editors, notebooks and the rest.
  - Icons are inline SVG in `js/icons.js`.
- **UI copy:** British/Singapore spelling (colour, organise), sentence case,
  plain everyday words, short hints. Buttons are verbs ("Bring in notes",
  "Unlock with Touch ID or Face ID"). Never show technical terms (PRF, SHA,
  IndexedDB) in the UI.
- **Comments:** each file opens with a plain-language comment saying what it
  does. Keep that up.

## Where things are

| Area | Files |
|---|---|
| Entry, routing, auto-lock, background jobs | `js/app.js` |
| Vault: unlock, in-memory notes, writes, events | `js/vault.js`, `js/db.js` (IndexedDB `second-brain` v3: stores `meta`, `records`, `files`, `local`, `filemeta`) |
| Encryption | `js/crypto.js`; Touch ID / Face ID in `js/deviceunlock.js` |
| Sync (GitHub Git Data API) | `js/sync.js` |
| Note model, regions, search | `js/model.js`, `js/doc.js`, `js/notework.js` (tasks, daily notes, ink summaries) |
| Typed notes | `js/views/note.js`, `js/editor/rich.js` (Tiptap), `js/editor/toolbar.js`, `js/fonts.js` (the fonts and text sizes everything shares) |
| Handwritten notes | `js/views/inknote.js` (screen), `js/editor/ink.js` (InkSurface), `js/editor/inkdraw.js` (drawing pages, pens, paper, PDF backgrounds), `js/editor/pagestack.js` (continuous view), `js/editor/zoomstrip.js` (writing window), `js/handwriting.js` |
| Highlights | `js/highlights.js` (finding highlights and the words under them), `views/highlights.js` (screen) |
| Side by side | `views/split.js` (two note screens in panes), button in `focus.js`, routing and `openBeside` in `app.js` |
| PDFs | `js/pdf.js` (import), `js/pdfview.js` (drawing pages sharp from the kept PDF), `js/bulkimport.js` + `js/views/importsheet.js` (many at once / Notability), `js/export.js` (PDF/Markdown export) |
| Whiteboards | `js/views/board.js`, `js/boarddraw.js` |
| Notebooks, covers | `js/views/notebooks.js`, `js/covers.js`, `js/coverart.js` (generated, see `tools/covergen.py`), `js/coverart2.js` (generated by `tools/covergen2.py`: run it, don't edit the output) |
| Tables: sums, growing | `js/tablecalc.js` (sums, no imports), `js/calcpick.js` (Work it out menu), `TableCalc` in `rich.js` (typed), `js/inkcalc.js` (handwritten) |
| Map | `js/views/map.js`, `js/graph.js` (force-graph canvas), `js/mapdata.js` (connections, themes), `js/mapassist.js` (Noticed, weekly digest, auto-link), `js/minimap.js` |
| On-device AI | `js/ai.js`, `js/ai-worker.js`, `js/semantic.js` (meaning index + related lists), `js/organiser.js` (files notes into regions), `js/ocr.js`, `js/recorder.js` |
| Other screens | `deleted.js` (Recently deleted), `today.js` (with `js/resurface.js` for "From your notes"), `inbox.js`, `notes.js`, `tasks.js`, `labels.js`, `tableview.js`, `ask.js`, `review.js`, `history.js`, `scanner.js`, `settings.js`, `gate.js` (create/join/unlock), `shell.js` |

## Data model in brief

- **Note** (`normNote` in `js/model.js`): `kind` is `note` (typed: `doc`/`body`),
  `ink` (handwritten: `pages[]`), or `board`. It also has:
  - placement: `region`, `inbox`, `notebook`, `section`, `parent` (sub-notes);
  - connections and labels: `links`, `suggested`, `dismissed`, `labels`,
    `tasks`;
  - attachments: `files`, `recordings`, `props`, `pdfText`;
  - display: `layers`, `layout` (`scroll` = endless page);
  - flags: `sealed`, `daily`.
- **Notebook:** `kind: notebook`, `sections[]`, `cover { style, color,
  photo, titleStyle }`, `paper`, `paperColor`.
- **Handwritten pages:** each page `{ id, paper, color, h, bg?, pdf? }`. The
  page's ink lives in a separate encrypted file (id = page id, gzip JSON with
  strokes and objects). `bg` is the file id of a background image (PDF page or
  photo). `pdf: { file, n }` points at the original PDF (one encrypted file per
  import, shared by its pages) and the page number there. `PAGE_W` = 1000
  units.
- **Sync repo layout:** `notes/<id>.json`, `files/<id>.bin`, `keyring.json`.
  One commit per sync.
- **Device settings** (`state.device`, kept encrypted on each device, not
  synced): `paper`,
  `paperColor`, `darkPaper`, `pageView` (`continuous`/`single`), `semantic`,
  `organise`, `autoLink`, `autoLockMin`, `sync {owner, repo, branch, token}`,
  `organiserLog` and more.
- **Synced settings** (`state.config`, `normConfig`): regions, labels, stickers,
  and `text { font, size, color, h1Size, h1Color, h2Size, h2Color, h3Size, h3Color }`
  (heading values null = follow the body, `HEAD_RATIO` in fonts.js; CSS vars
  `--hN-size`, `--hN-ink`, `--hN-ink-dark`; PDF export via `headsFor`), the default text (`normText`; font null =
  the usual one, Spectral in notes and Overpass in text boxes; colour null = the
  app's ink). Two rules, by design:
  - Since `sb-v29.1` (owner's request) a change applies only to notes made
    after it. Notes aren't rewritten: `config.textPast` keeps earlier defaults
    as `{ until, font, size, color }` and `textFor(n, config)` (`model.js`)
    gives a note the default in place at its `createdAt`. `withNewText()`
    records a change (several changes with no note made in between collapse
    into one). `applyTextDefaults(t, el)` (`theme.js`) sets the CSS variables
    (`--note-size`, `--default-note-font`, `--note-ink`, `--note-ink-dark`)
    on the page for the current default and on each note's editor host
    (`note.js`, `today.js`) for that note's; "usual" is set outright there.
    A note's own `font` and text marks still win. PDF export (`export.js`,
    `pagedexport.js`) uses `textFor` too. Sizes 12 to 28.
  - Placed objects copy it when created and then keep their own: ink text
    boxes get `o.size` (`boxSize()`), `o.font`, `o.color`; whiteboard text gets
    `color` and starts at the nearest S/M/L size. Changing the default later
    must not move text over handwriting.
  - Fonts, sizes and the 18 px / 20-unit relation live in `js/fonts.js` only
    (no imports, so `theme.js` and `model.js` can use it).
  - `saveConfig(patch)` stamps each changed key in `config.stamps`; a sync
    conflict on the settings record is merged per key (`mergeConfig` in
    model.js, newer stamp wins; unstamped keys from the side saved last).
    Before `sb-v29.5` this device's whole copy won and the other device's
    change (e.g. a new default size) was lost.

## Things that are easy to break

- **Highlights** (`highlights.js`): highlighter strokes (`t: 'hl'`) grouped per
  page (same colour, within 90 s, next one just below), plus typed `highlight`
  marks. Words: the PDF's text (`pdfWords`, pdf.js text content split into
  words, positions in page units), else handwriting lines (`groupLines` +
  `n.hw`, read on demand), else OCR of the crop. Rules in `pickWords`: a word
  counts at >= half its columns covered (6 columns x 3 rows sampled against
  the stroke's band); the best line plus any line with >= 60% of its score;
  notes `drift` (slanted > half a line, or touched another line), `high`/`low`.
  Ink notes keep `hlPages` (pages with highlights) in `inkSummary`; older notes
  get it worked out once when Highlights opens. Pictures are `renderPageCanvas`
  crops, cached, dropped when sealed notes lock. `t6d`.
- **Side by side** (`views/split.js`): two `note.js` mounts in `.split-pane`
  (`nb-pane` too, and `transform` so `position: fixed` screens stay inside).
  Each side gets a ctx whose `navigate` keeps notes opened from it on its own
  side. Only wide screens (`isWide`, >= 900 px); the route falls back to one
  note otherwise. The active side (last pointerdown) gets the keys; pens are
  shared through `state.device.ink` (inknote picks up `device` events). After
  one side is swapped out, `inking`/`boarding` body classes are put back.
  Pairs and the split share are device settings (`besides`, `splitShare`).
  `t6e`.
- **Recently deleted** (`vault.js`: `binNote`, `binNotebook`, `restore`,
  `deleteForever`, `purgeBin`; screen `views/deleted.js`):
  - Deleting from the UI sets `binnedAt` (and `binBatch` for a notebook and
    the notes deleted with it) and saves the record, so it syncs. `place()` puts
    anything with `binnedAt` in `state.bin`, never `state.notes`/`notebooks`,
    so every other screen ignores it with no extra checks.
  - `deleteNote`/`deleteNotebook` now mean "for good" (bin, 30-day purge, empty
    notes nobody wrote in). Files go only then.
  - Links are kept while binned (the map skips links to missing notes) and work
    again on restore. Sub-notes move up a level when the parent is binned.
  - `purgeBin()` runs 3 s after unlock and every 12 h. Sealed binned notes
    leave `state.bin` when sealed notes lock.
  - An older app version would treat a binned note as normal (its `normNote`
    drops `binnedAt`), so devices should update.

- **Saving a note** (`vault.saveNote`): saves of one note run one at a time
  in the order asked (`saveQueue`, per id). Background jobs that only add
  to a note (handwriting reading `handwriting.js`, page summaries
  `refreshInkSummary`) pass a function and `{ id }`: it gets the NEWEST note
  when its turn comes (return null to skip), so they never write an old copy
  over a newer change. Before v28 the handwriting reader could save a stale
  copy after the owner switched how pages show, flipping the setting back
  (t5r failed 3 to 10% of runs). Never await a save of the same note from
  inside a save of it (it would wait for itself).
- **Typed-note pages** (`js/editor/pages.js`, `js/pagedexport.js`, panel
  `pagesPanel` in `views/note.js`): `n.pageMode` ('down' | 'next' | null =
  Endless), saved with `touch:false`; daily notes and the map's compact panel
  are always Endless (Endless notes never load pages.js). One editor; pages
  are layout only: after each change (one rAF, never mid-composition) the
  top-level blocks and top-level list items are measured and the shared
  `flow()` moves a block that would cross a page's bottom margin to the next
  page (a heading moves with the next block; `pageBreak` forces a page; a
  block taller than a page stays and runs over the gap). Moved blocks get
  decorations outside the document and undo history: `.tp-push` (a clear
  top border, `--tp`) or `.tp-push-m` (top margin, for tables, callouts,
  post-its, quotes). Sheets and "Page N of M" are drawn behind in
  `#n-sheets` (`display: contents` in Endless); Next page clips it to one
  page and turns the page when the cursor leaves it; `pager` (also
  `#n-sheets.pager`) has `sheetOf`/`goTo`/`reveal`/`current`/`stats`. PDF
  export of paged notes uses the same `flow()` at the page width last seen on
  this device (`seenWidth`, else `REF_W` 688 px), so a PDF made on a phone
  has the iPad's pages; `drawRichText` takes optional `lineH`/`gap`.
  `pageBreak` is an atom node (`addPageBreak`; Backspace at the start of the
  next line removes it); docread's Word page breaks use the same node.
  Paragraphs never split across pages. **An older app version shows a note
  with a `pageBreak` as empty (unknown node) and would save it empty: keep
  devices updated.** Classes are `tp-` (`pg-label` belongs to handwritten
  notes). `t6o`.
- **Ink canvases are windowed:** only the part of a page near the screen has
  pixels (`MAX_PX`).
  - Placement uses `pageEl.offsetTop` relative to `.ink-scroll`, so wrappers
    between them (the continuous view's `.ink-stack` and `.ink-slot`) must
    stay unpositioned.
  - The continuous view moves the one live `InkSurface` page element between
    slots. The other pages are pictures, drawn near the screen and dropped
    when far.
  - A Pencil touch on another page makes it live immediately and forwards the
    pointer event.
  - Supporting hooks: `setPage(page, data, { keepScroll })`,
    `opts.onLayout` and `surface.zoomTarget`.
- **Zoom** (`ink.js`, `bindPinch`/`setZoom`): 1x (page fits the width) to
  `ZOOM_MAX` 6x. A two-finger pinch is read from touch events (not Safari's
  gesture events, which are only `preventDefault`ed): a CSS transform follows
  the fingers, then `setZoom(z, anchor, to)` lays out once and scrolls so the
  spot that was between the fingers ends up under them. The anchor is the page
  (or continuous-view slot) plus fractions, measured before the transform.
  `zoomAnchored` stops `PageStack.sizeAll` re-centring meanwhile. A finger
  stroke or drag in progress gives way to the pinch (`dropFingerAction`); the
  Pencil never does. Ctrl/cmd + wheel zooms around the pointer, coalesced per
  frame. `.zoom-pill` shows the zoom; tapping it fits the page. `t5z` pinches
  with CDP touch events.
- **Saving ink:** saves are debounced (600 ms) per page id. Always `flush()`
  before switching pages. The `fresh` map keeps the newest data of pages just
  left.
- **PDFs:** import (`pdf.js`) keeps the original PDF (up to 40 MB; GitHub's
  100 MB file limit and base64 in sync) plus a 1240 px JPEG per page (`bg`,
  for thumbnails, first paint and older app versions). Bigger PDFs get 2400 px
  JPEGs only.
  - `pdfview.js` draws the visible window from the PDF: `pdfTile()` for the
    live page (`ink.js`) and the writing window (`zoomstrip.js`, its own
    `who` so they don't cancel each other), cached by (page, scale, window)
    within 96 MB; `pdfAreaReady()` for pictures (continuous view) and
    exports. At most 3 PDFs stay open.
  - `normPage` must keep `pdf`. `pageFileIds` includes it once; deleting a
    page or note deletes the PDF only when no page uses it (`pdfInUse`).
  - PDF export embeds the original page with pdf-lib (`embedPage`, crop box)
    and draws the writing on top as a transparent PNG; turned (rotated) pages
    fall back to a picture.
- **Meaning lists** (`nearLists()` in `semantic.js`):
  - Worked out for all pairs once (time-sliced in the background when big),
    then patched for changed notes only.
  - Saved encrypted on the device as `near:lists`, with sealed notes left out.
  - Vectors use their saved int8 form (`mean` from the chunks), so results are
    identical after unlocking again.
  - `mapdata.connections()` is memoised by `vault.rev` + `nearVersion()`.
  - `RELATED_MIN` = 0.32 was calibrated on real notes.
- **Map** (`graph.js`):
  - force-graph is loaded only when the map opens (and preloaded 4 s after
    unlock).
  - `autoPauseRedraw(true)`, with `poke()` to redraw after state changes.
  - A save that doesn't change the map's shape doesn't restart the layout
    (an order-free hash).
  - Big maps get fewer warm-up ticks and a time limit on settling.
- **Sync limits:** GitHub allows about 80 content requests a minute and 500 an
  hour.
  - Sync uploads in batches (budget 70 a minute, 440 an hour, tracked in
    `localStorage`), small bundles first.
  - A note's files go up before the note.
  - Rate-limit answers become state `uploading` with a retry, never an error.
  - When: 4 s after a local change (`scheduleSync`), at once when the app is
    hidden with a change still waiting (`pendingLocal`; iPadOS pauses hidden
    apps), on becoming visible, and every 3 min while visible.
  - Conflicts: typed notes keep the newer version plus a "conflict copy" in
    the inbox (`vault.saveConflictCopy`). Ink pages merge strokes; notebooks
    merge. A sealed conflict waits while sealed notes are locked
    (`sealedWaiting`, notice "Open sealed notes").
  - **An open editor never saves over a change from elsewhere** (`editguard.js`,
    used by `note.js` and `today.js`): it remembers the version it matches;
    nothing typed since → show the new version (`bringIn`); typed → keep
    ours and save theirs as a conflict copy. `t6v`.
  - **Removals** (`localGone` in `attemptSync`): a note gone from GitHub that
    wasn't in this device's bin is kept in Recently deleted here
    (`vault.keepRemoved`: record and its files `localOnly`, not uploaded;
    Put back uploads them) unless `looksEmpty`; more than `MASS_REMOVAL` (20)
    at once are held (`removalsHeld` in meta, notice with Keep them / Remove
    here too, `keepRemovals`/`applyRemovals`). A cut-short tree
    (`truncated`) is read folder by folder, else sync stops (`TREE_TOO_BIG`).
    Sealed ones wait while locked. `t6v`.
  - While the app is hidden, `scheduleSync` syncs at once; the note,
    handwritten page and whiteboard screens save on `visibilitychange` hidden.
  - **Sync never reads every file** (since `sb-v30.3`): `files.list()` reads
    `filemeta` (each file's record without `data`, plus `size`), which
    `db.js` writes in the same transaction as `files` (`put`, `putMany`,
    `del`, `clear`); the v3 upgrade fills it once from the files there. File
    contents are read with `files.get` only to send or merge. `files.all()`
    is left for nothing in sync; don't bring it back there. A pull never
    overwrites a local file that is dirty (repairs its details instead).
  - **The note being written is held** (`writingIn(id, on)` from `inknote.js`
    and `board.js`; `holdWriting`, `heldSince`, `HOLD_MS` 5 min): its record
    and files aren't pushed by quiet syncs while it's open, at most every
    5 min; leaving it, the app hidden or a non-quiet `syncNow()` (Sync now)
    sends them (`urgent`). `state.sync.held` drives the status line. Before
    30.3 a page went up whole after every 4 s pause (about 10x its size in
    the GitHub copy). `t6x`.
- **Drawn checkboxes** (`handwriting.js` `findBoxes`/`boxTasks`, since
  `sb-v30.5`): a one-stroke square (closed, 12 to 90 units, square corners:
  a point within 0.16 of its size from each corner, which a circle never
  has; 85% of points near the edges) or a snapped `rect` is a box; strokes
  centred inside it are ticks. `groupLines` leaves boxes and ticks out
  (so lines with them got new keys and were read again once). `inkSummary`
  adds `{ tid: 'k-<stroke id>', stroke, text, checked, doneAt, due, page }`
  for the writing line just right of each box (words from `n.hw`, else
  "Handwritten task, page N"; due from `findDue`). `setTask` on one draws a
  tick with the box's pen or removes (and tombs) the ticks; a due change
  throws a plain message (write the date on the line).
- **Tables and sums** (since `sb-v30.6`): `tablecalc.evalGrid(grid, { body,
  loose, fmts })` does spreadsheet sums: a cell starting `=`; letters are
  columns, a letter alone = the same row (`sameRow`), `A2` a cell (rows from
  the top, header = row 1), `A2:A6` a range. Functions (`FUNCTIONS`): AGG
  (SUM, AVERAGE, MEDIAN, MIN, MAX, PRODUCT, COUNT, COUNTA: a lone letter =
  the cells above in that column from `body`), IFS (SUMIF, COUNTIF,
  AVERAGEIF; `criterion()`: "Food", ">100", "<>Paid", * and ?, any case),
  ONE (ROUND, ROUNDUP, ROUNDDOWN, ABS, MOD, POWER, SQRT: a lone letter = the
  same row), IF (lazy: the branch not taken raises nothing), AND, OR, NOT;
  comparisons give Yes/No, `&` joins words, straight or curly quotes. Blank
  inputs give a blank answer; errors `bad`/`loop`/`zero`/`text`/`fn`/`none`
  (`ERRORS`). Money signs, commas and % carry to the answer (money keeps the
  money values' decimals; SUMIF only those it added); `fmts[r][c]` ('kind:dec',
  `FORMATS`: '' as it comes, num, money, pct) overrides through `showAs`.
  Typed cells keep it as the `fmt` attribute (ShadedCell/Header, `data-fmt`,
  `setColumnFmt`, copied by fill-down and new rows); handwritten tables as
  `o.fmt` {col: 'kind:dec'}. `rich.sortTable(editor, down)` (⋯ menu) keeps
  the header and a total row in place, numbers/answers by value, words by
  `localeCompare` numeric, empty rows last. Work it out (`calcpick.sumPicker`)
  has Show answers as / Decimals chips (live, menu stays open) and the list
  of every sum (`<details>`). Typed tables: `TableCalc` in rich.js decorates (answer
  widget `.tc-val` + `.tc-hide` over the text; the sum and a `= answer`
  preview while the cursor is in that cell), shows `.tt-col` letters and the
  `.tt-bar` widget (Row, Column, Work it out, ⋯ = `toolbar.tableMenu`) only
  while editable with the cursor in the table; leaving a cell with a new
  same-row sum fills the EMPTY cells below (toast with Undo, by table index
  and cell place); `appendTransaction` gives a new row the row above's
  same-row sums; Row adds above a last total row. The document keeps the
  sums; `body` Markdown (`tableMd`) and `drawRichText` show answers
  (`jsonTableResults`). Insert > Table asks the size (`tableSize`, 8 x 8
  grid). Handwritten tables (objects `type: 'table'`): `calc` {col: '=A-B'},
  `total` (the last row adds up each column; adding it adds a row), `vals`
  {"r,c": text} kept on the object and drawn by `drawTableSums`;
  `InkSurface.sumsSoon` (1.2 s after `changed()`, 0.6 s after `setPage`,
  also `replaceData`) reads each cell's strokes (`inkcalc.cellStrokes`:
  stroke middle inside the cell) with `readStrokes`, cached by stroke ids,
  `loose` number reading; turned tables aren't worked out. Tests stub
  `inkcalc.reader.read`. `t7a`.
  Since `sb-v30.7` (`t7c`): **column widths**. Typed: Tiptap's TableView
  applies cell `colwidth` (screen px; merged cells keep one per column);
  `colGrip` widgets (`.tt-grip`, on each first-row cell but the last, only
  with the bar) set it live on the `colgroup` and commit with `setColWidth`;
  `evenColumns` (⋯ Make columns even) clears them; `drawRichText` turns them
  into shares of a 688 px reference. Handwritten: `o.cw` = each column's
  share of `o.w` (`tablecalc.tableCols`/`colAt`/`withWidths`; left out when
  even). `.sel-col` handles on a straight selected table:
  `startColWidth`/`dragColWidth`/`endColWidth` (kind `colw`) widen one
  column and move the later columns' writing (copies, new ids at the end,
  old ids tombed; never mutate strokes in place, undo shares them);
  `updateTable` keeps widths, gives new columns the average, fits the page,
  and moves each column's writing with its left line (Make columns even
  too). `cellStrokes` uses `colAt`. **Moving rows** (typed): `rich.moveRow`
  (↑ ↓ in `.tt-bar`, ⋯ Rows and columns) swaps rows under the header, never
  past a last total row (`totalRow`), and rewrites single-cell refs with
  `tablecalc.swapRowRefs` (runs and quoted words untouched).
  **Whiteboard tables** (`board.js`, objects `type: 'table'`: `cells`
  [[text]], `header` (false = none), `w`; height from the page, canvas
  `tableHeight`): Table tool (key B; fits the screen when placed), cells
  edited one at a time (`editCell`/`endCell`: the sum while typing; Tab next
  cell / new row, Enter down, Shift+Enter new line, arriving by key selects
  the cell), same-row sums copied to empty cells below (not broken ones),
  a broken sum toasts its `ERRORS` line; selection bar Add row (above a
  total row, same-row sums carried) / Add column (up to 12) / ⋯ `tableMenu`
  (header, move or remove the row and column last typed in: `lastCell`).
  `boarddraw.tableShown` (answers), `drawObject` draws it, `boardSummary`
  gives a Markdown table. An older app version shows nothing for it.
- **Dates in words** (`doc.findDue(text, today)`): today/tonight, tomorrow,
  the day after tomorrow, weekdays (short names only after on/by/this/next/
  before/due; "next Fri" = in next week, weeks from Monday), next week
  (Monday), this weekend, end of the week/month, in N days/weeks, "16 Dec",
  "Dec 16", "16/12" (day first; more than a month past = next year).
  Used by `AutoDue` in rich.js (checklist items, on leaving the item, only
  words typed then; Undo sets `taskItem.attrs.autoDue = 'no'`), the Today
  and Tasks quick boxes and drawn tasks.
- **#labels** (`HashLabels` in rich.js): `#word` + space/punctuation becomes
  a `labelChip`; `labelForName` finds a label by name (any case, `-`/`_` =
  space) or makes one in an unused `LABEL_COLORS` colour (`saveConfig`
  sets `state.config` before it writes, so the chip has its name at once);
  one made this way and unused 4 s later is removed (`dropIfUnused`).
  `mdToDoc` turns `#Name` of an existing label into a chip (never makes
  one, so viewing old notes changes nothing). `n.tags` is called
  "Keywords" in the UI; "tags" no longer appears.
- **Organiser:** classifies by exemplar phrases (0.6 × best + 0.4 × second).
  The thresholds come from measurements. Re-measure if you change them.
- **iOS Safari:**
  - WebAuthn calls need a fresh tap.
  - `touch-action` is set on the page (fingers scroll, the Pencil writes).
  - Stylus touches are `preventDefault`ed.
  - The `maximum-scale=1` viewport on iOS stops auto-zoom.
  - iPadOS 26 blurs the top of a Home Screen app (soft title and back
    button) unless a solid full-width bar (> 10 px) sits on the top edge.
    `.edge-guard` in `index.html` is that bar: background clipped to text so
    it paints nothing, `pointer-events: none`. Keep it first in `<body>`,
    outside `#app`. Chromium can't show the blur; `t6f` checks the bar.

## Testing

Playwright (Python) end-to-end tests are in `tests/`; see `tests/README.md`.
**Safari's engine:** `./runall.sh --webkit` runs a set in WebKit, the engine
of iPad and iPhone (setup: `python3 -m playwright install webkit` and
`install-deps webkit`; `cdn.playwright.dev` is allowed in the environment).
Run it for anything touch, menus, toolbars or editing. It found that a
`preventDefault()` on `pointerdown` makes WebKit drop the tap's click (fixed
in v30: only for mouse). Limits there: no clipboard permissions, no mouse
wheel on phone size, no CDP; PDFs with pictures draw blank in the page
(`dbg.pdf_pixels` reads PDFs in Python instead).
`cd tests && ./runall.sh` serves the app on 127.0.0.1:8765 and runs about 55
tests at phone and iPad sizes, in about 20 minutes. Every test must pass before
pushing, and new features get a new test.
- `tests/mockgh.py` stands in for the GitHub API.
- Touch ID tests use Chromium's virtual authenticator on `localhost`.
- `tests/perf/` measures speed (`scale.py 10000` loads 10,000 notes).

Baselines at 10,000 notes (headless, no GPU):

| Action | Time |
|---|---|
| Unlock | ~1.2 s |
| All notes | 0.09 s |
| Search | ~0.1 s |
| Map opens | ~4 s, then idle |
| Save with the map open | ~0.06 s |
| Startup JS before unlock | ~870 KB (0.3 s to the lock screen at 4x CPU slowdown) |
| 1,240 written pages: unlock / open a 40-page note | 0.25 s / 0.3 s |
| Long PDF flipping | memory stays flat (decoded pages kept: about 7) |

## Requests from the owner

### 3 Nov 2026, done on 6 Nov 2026 (`sb-v16`)

1. **Long notebook names fit on covers.** `fit()` in `js/covers.js` breaks a
   name onto two lines at a word (three if two would be tiny) once one line
   would drop below 80% size. Each cover's title box has `g` (a second line
   grows `up`, `down` or from the `mid`dle) and `b` (the top and bottom the
   letters may use: the label or band). "…" only for a name that can't fit
   even then. `t5s` checks every cover, printed and handwritten, with long
   names; `tests/perf/covershot.py all` shows them.
2. **Moving around when zoomed in on a handwritten note.** `.ink-scroll` and
   `.ink-stack` use `align-items: flex-start` with `margin-inline: auto` on
   their children, so a page wider than the screen starts at the left edge.
   `t5x` zooms to 2x and scrolls and drags to both edges, in both views.
3. **PDF import keeps full resolution.** See "PDFs" above; `t5y`. Notes
   imported before keep their JPEGs ("Make sharper" not built: re-importing
   the PDF does it).
4. (Left blank. On 6 Nov the owner said to ignore it.)

### 6 Nov 2026, done the same day (`sb-v17`)

1. **More covers**: 28 more in new collections (Futuristic, AI & data, Lined &
   paper, Fun, Calm, plus four for Nature), drawn by `tools/covergen2.py` into
   `js/coverart2.js`. `t5s` covers them. In "All" covers are sorted by
   collection.
2. **Default text size and colour in Settings** (plus font): see "Synced
   settings" above; `t6a`.
3. **Zoom that follows the fingers**, deeper (6x): see "Zoom" above; `t5z`.
   Previously the pinch scaled around the screen's middle, the continuous view
   then re-centred it, and it stopped at 3x.

Follow-up after a code review (`sb-v18`): the default text now reaches PDF
exports and new whiteboard text, the Settings hint says what follows it live
and what doesn't, fonts and sizes moved to `js/fonts.js`, and
`tools/README.md` documents `covergen2.py`.

A redesign mockup (slim menu rail, one-row writing toolbar, cover shelf) was
shown on 6 Nov; the owner said to ignore it. Don't build it or bring it up
unless they ask.

### 6 Nov 2026, later the same day (`sb-v19` to `sb-v22`)

Research (`docs/research/2026-11-06-feature-ideas.md`) ranked 14 ideas; the
owner picked 1 to 4, all built:

1. **Recently deleted** (`sb-v19`): see "Recently deleted" above; `t6b`.
2. **From your notes on Today** (`sb-v19`): on this day in past years plus
   one older note worth another look (`js/resurface.js`); `t6c`.
3. **Two notes side by side** (`sb-v20`, mockup approved first): see "Side by
   side" above; `t6e`. Fixed in `sb-v21`: the button did nothing for a note
   open inside a notebook (`#/notebook/B?note=A`, the iPad's usual way).
4. **Highlights** (`sb-v20`): see "Highlights" above; `t6d`. Highlights sync
   (they are strokes in the encrypted page data).

**Soft text at the top on iPad** (`sb-v21`, `sb-v22`): the note title and back
button looked blurred on the iPad only (a laptop was fine). `sb-v21` turned
off Safari's own button look (harmless, didn't fix it). The cause is iPadOS
26's top-edge blur for Home Screen apps; `sb-v22` added `.edge-guard` (see
"iOS Safari" above). The owner confirmed on their iPad that it's sharp now.

### 6 Nov 2026, evening (`sb-v23`)

1. **Text boxes go where you draw them** (handwritten notes): with the text
   tool, a drag draws the box (dashed outline while dragging, `.tb-draft`);
   the box takes that position and width, shows the drawn height while you
   type (`drawnH`, not saved), and the words wrap inside. A tap still makes a
   box, now kept inside the part of the page on screen (`visibleArea()`), so
   it doesn't run off the screen when zoomed in. On the page,
   `drawRichText` breaks a word wider than the box between letters, like
   `overflow-wrap: anywhere` does while typing. `t6g`.
2. **Changing a typed note's title**: the title could only be changed in
   editing mode (Edit, or tapping the text), so tapping the title while
   reading did nothing, which felt like "sometimes it works". Tapping the
   title now starts editing with the cursor at the end of the title. Handwritten
   notes and whiteboards already rename by tapping their name. `t6g`.
3. **Notebook lists newest first**: notes (and sub-notes under a note) sort
   by `updatedAt`, most recent at the top, instead of the order they were
   made. Writing on a handwritten page counts (the page summary saves the
   note). PDF export of a notebook still uses the order notes were made. `t6g`.

### 7 Nov 2026 (`sb-v24`)

**"Emptied Recently deleted on the iPad, still there on the computer."**
Emptying already synced (`deleteNote` calls `changed()`; deletions go up as
`sha: null` tree entries and other devices drop them as `localGone`), and
the other device's list clears at its next sync. The gap: the sync waits
4 s after a change, and an iPad app put away within that time is paused
until it's opened again, so the deletion stayed on the iPad. Now a waiting
change is sent at once when the app is hidden. A computer only picks it up
when it syncs (tab shown again, every 3 min, or Sync now). `t6h` (two
devices; its waits use `page.wait_for_timeout`, since `mockgh` answers from
the test's own thread and `time.sleep` would stall it).

### 8 Nov 2026 (`sb-v25`)

1. **Moving a text box without switching tools** (handwritten notes): with
   the text tool, a drag that starts on a text box or post-it moves it (it
   becomes a selection and uses `startMove`, then the selection is cleared;
   `drawing.hit`, `fromText`); a tap still opens it. While typing, the round
   grip (`.tb-move`) moves the box. Moving or widening (`editGeom`) is saved
   on Done even if the words didn't change (before, a width change alone was
   only saved with a later change), with one undo step taken at the first
   drag. `t6i`.
2. **Pasting pictures** (`js/clipimages.js`): Ctrl/Cmd+V with a picture goes
   into the note, never Capture. Typed notes and Today's note: the editor's
   `handlePaste`/`handleDrop` (`createRichEditor({ images })`,
   `insertImageFiles`); while reading, `note.js` catches the paste on
   `document` (capture phase), starts editing and adds it at the end.
   Handwritten pages: `inknote.js` places it in view (`insertImage`).
   Whiteboards: their paste listener moved from the board element to
   `document` (with nothing focused a paste never reached it). Each skips
   typing targets, open sheets and the inactive side-by-side pane, and calls
   `stopImmediatePropagation`; `app.js` ignores `defaultPrevented` pastes.
   "Paste a picture" (typed Insert menu, handwritten + menu) uses
   `navigator.clipboard.read()` for the iPad without a keyboard. A picture
   inserted while another is selected goes after it (it used to replace it,
   with Insert > Image too). `t6i`.

### 8 Nov 2026, later (`sb-v26`, mockup approved: "both")

1. **Numbers in the menu** (`js/counts.js`, `views/shell.js`): "N due" on
   Today and Tasks (the same number: open tasks due today or earlier; the
   owner asked for "due", not "late"), tasks left, one line per region with
   tasks under Tasks (links to `#/tasks?by=region&region=<id|none>`), labelled
   spots and highlights. `menuCounts()` is memoised by `vault.rev` + day,
   with each note's numbers in a `WeakMap` keyed by the note object (a saved
   note is a new object), so only changed notes are recounted. Handwritten
   highlights come from `n.hlCount` (worked out in `inkSummary`, fixed up when
   Highlights opens), else `hlPages.length`. `.due-count` (not `.due-pill`,
   which task rows use). `t6j`.
2. **Tasks by region** (`views/tasks.js`): a third grouping, regions in
   their order then "No region" (inbox and daily notes), each with "N to do"
   and "N due"; `region` param shows one region with "Show all regions".
3. **25 region colours** (`PALETTE`, `REGION_COLOUR_NAMES` in `model.js`):
   13 added, text colours >= 5.9:1 in both themes. Settings shows a grid of
   dots (popover) instead of a list of names; other regions' colours are
   marked. `t6j`.
4. **Contents and Pages for typed notes** (`views/contents.js`, button in
   the note's top bar): headings with reading time (to the next heading at
   the same level or above), the one you're in marked, jumps that land under
   the sticky toolbar (instant for long jumps, smooth for short), Back to top,
   To the end. Pages reuses the PDF export's layout (`typedPages(n, { px })`
   in `export.js`; each canvas has `range` [from, to, total]); page i maps to
   the note on screen by its share of the span from `#n-head` to the end of
   `#n-rich`, so labels and jumps are close, not exact, on narrow screens.
   Works in a notebook's pane (it finds the scrolling box). The old Outline
   panel stays on very wide screens. `t6j`.

### 12 Nov 2026 (`sb-v27`, plan approved; built with helper agents)

The owner asked for: "Mark up a document" (Word, PowerPoint, PDF, pictures,
not only PDFs), sections from imported files shown automatically, pages in
typed notes (add page; endless or next page, per note; text flowing onto the
next page), a layout fix, and the spec docs (above). Decided with the owner:
Word/PowerPoint look close to the original, not exact (on-device only);
typed-note text flows to the next page; page view is per note; docs go to
Google Drive. A mockup of the import screens and typed-note pages (row 3 of
the owner's mockup canvas) awaits approval. v27 ships:

1. **Typed note pushed right inside a notebook** (wide iPad, e.g. 1376 px):
   the Outline panel is hidden in `.nb-pane`/`.split-pane` but `with-outline`
   kept its 264 px margin. `drawOutline()` now treats those panes as narrow,
   plus a CSS safety rule. `t6k`.
2. **How pages show, per note** (handwritten notes and PDF markups):
   `n.pageView` ('continuous'|'single'|null, ink only) read by
   `continuousOn()`, falling back to `state.device.pageView`; saved with
   `touch:false`. One "How pages show" group in the Pages sheet: Scroll down
   / Next page / Endless (= `layout: 'scroll'`, hidden for notes with
   `bg`/`pdf` pages). Labelled Pages button on wide screens; "Pages and
   layout" in the ⋯ menu. Old selectors `data-view`/`data-layout` are now
   `data-how=down|next|endless` (t5i, t5r, t5x, t5y, t5z updated). `t6l`.
3. **Word/PowerPoint reader** (`js/docread.js`, not wired to the UI yet):
   `readDocx` gives a typed-note doc (headings: Word Title and Heading 1 -> 1,
   Heading 2 -> 2, 3+ -> 3; lists from numbering.xml; tables with the first
   row as header; `imageFile` placeholders + `images`; explicit page breaks as
   `{type:'pageBreak'}` blocks that the editor doesn't know: lay pages out on
   them or strip them before saving) plus `sections`. `readPptx` gives slides
   with shapes at fractions of the slide (placeholders inherit position and
   text style from layout/master), pictures, tables, titles, background, notes
   and `p14:sectionLst` sections. Not read: charts, SmartArt, EMF/WMF, crops,
   fills, Word fonts. Fixtures and their expected structure:
   `tests/fixtures/` (regenerate with `make_fixtures.py`). `t6m`.
4. **Spec v27** in `docs/spec/` (see "Docs to keep up to date").

Opening a never-written handwritten note creates its page file, which bumps
`updatedAt` once; notes with writing keep their time when opened (checked).

### 12 Nov 2026, later (`sb-v28`, mockups approved; built with helper agents)

1. **Mark up a document** (`views/docsheet.js`, `js/docintake.js`,
   `js/docpages.js`, `js/docsections.js`, `views/inkcontents.js`): the
   notebook button and Capture say "Mark up a document" and open a sheet
   (PDF / Word / PowerPoint / Pictures tiles, Choose files, the
   close-not-exact hint). PDFs as before; Word, PowerPoint and pictures go
   through `docintake.readFile` -> `documentPages(file, { sealed })`: Word
   laid out as A4 pages with the typed-note engine (`typedCanvases(n, {
   heading: false })`, split at page breaks, rendered 1654 px JPEG
   backgrounds), slides drawn at 2000 px (placeholders inherit from layout
   and master; text shrinks to at most 60% to fit), pictures via the photo
   page path; Word pictures are stored only while drawing and deleted
   afterwards. One file goes through `handoff.js` to `inknote.importFile`
   (progress sheet with Cancel; cancel deletes what was stored); several or
   a zip through `bulkimport.js`, a note each; dropping on a notebook or the
   map routes the same way; old .doc/.ppt get a toast. Notes get `source:
   'docx'|'pptx'`, `pdfText` = the document's text, and `docSections:
   [{ title, level, pageId }]` from Word headings, PowerPoint sections and
   slide titles, or PDF bookmarks (`docsections.pdfOutline`, pdf.js
   `getOutline`); they point at page ids so adding, removing or reordering
   pages keeps them right (`docsections.resolve`). The Contents button in a
   handwritten note shows only when it has sections. `t6n`, `t6q`.
   After the v28 code review (two Opus reviewers, standards and spec):
   the + menu and the Pages sheet inside a handwritten note say "Add a
   document" and take PDF, Word, PowerPoint and pictures (several at once,
   added in order after the current page, sections appended); several
   pictures chosen or dropped together become ONE note with a page each
   ("Pictures, <date>", grouped per folder in `bulkimport.collect`; owner's
   decision), documents a note each; pictures dropped on the map with a
   document come along (alone they still go to Capture); Capture's Mark up a
   document opens the same sheet; after a Word/PowerPoint import
   `docintake.warningText` says in plain words what couldn't be shown;
   `docintake.fileTitle` is the one rule for a file's note title. Also fixed:
   notebooks.js added a drop listener to `#main` on every visit and never
   removed it (stacked import sheets); `destroy` removes it now.
2. **Pages in typed notes**: see "Typed-note pages" above. Pages button in
   the top bar (phones: ⋯ -> Pages and layout), Add page here, Insert ->
   New page (also in the `/` menu); adding a page to an Endless note
   switches it to Scroll down. `t6o`.
3. **15 fonts**: 8 more from Fontsource (OFL), bundled in `fonts/` and the
   offline list: Lora, EB Garamond, Merriweather, Playfair Display, Inter,
   Lexend, Patrick Hand, Kalam. `fontIdsIn`/`loadFonts` in fonts.js load
   only the fonts a note uses before canvas drawing (PDF export, page
   pictures). Whiteboard text keeps its serif/sans choice. The font menu
   shows each name in its own font, so opening it loads all 15 once. `t6p`.
4. **Home screen icon**: the owner picked C2, a navy brain of coloured dots
   on white. Source in `icons/source/` (icon.svg, icon-maskable.svg with the
   picture shrunk for round masks); PNGs rendered from them. iOS only shows a
   new icon after the app is removed from and added back to the Home Screen,
   and **removing a Home Screen web app can delete its storage (the notes on
   that device)**: tell the owner to Sync now first and set the device up
   again with "Set up from another device" (repo, token, passphrase), never
   that notes simply stay. Updates themselves never need a reinstall.
   The owner declined showing the logo inside the app.

### 15 Nov 2026 (`sb-v29.1`; the owner asked for 29.1, not 30)

1. **Paper colour for typed pages**: `n.paperColor` ('ivory'|'night'|null =
   white; typed notes only, saved with `touch:false`), chosen in the Pages
   panel when the note shows as pages. `#n-sheets[data-paper]`; Dark paper in
   light mode redefines the theme tokens inside `.sheets.tp-on` and uses the
   `--tcd`/`--hld` dark text colours. Dark mode keeps dark pages. PDF export
   (`pagedexport.js`) fills the page colour and draws with `setInkTone(true)`
   on Dark. `t6o`.
2. **Face ID on iPhone "doesn't seem to work"** (iOS 27): the unlock screen
   tries Face ID on opening, without a tap; iOS can leave that try hanging,
   and the button stayed disabled for up to 90 s. Now each try has an
   `AbortController` and a tap aborts the stuck one and starts a fresh one
   (`deviceunlock.unlock({ signal })`). `t5t` simulates the hang. Not yet
   confirmed on the owner's iPhone: if it still fails, ask what they see
   (switch greyed out in Settings, an error message, or nothing).
3. **Text size 12** in Settings' default text (`TEXT_SIZES`). `t6a`.
4. **Default text only for new notes**: see "Synced settings" above. `t6a`.
   Settings shows the version as "Version 29.1" (`appupdate.js` reads
   `sb-v29.1`).

### 15 Nov 2026, later (`sb-v29.2`)

**"In Settings on the iPhone I can't tick Touch ID / Face ID; on the iPad I
can."** The switch was disabled whenever the browser didn't confirm support
(`isUserVerifyingPlatformAuthenticatorAvailable()` false, or
`getClientCapabilities()['extension:prf'] === false`), with a misleading
"needs iOS 18" hint. Now `deviceunlock.support()` gives 'yes' | 'maybe' |
'no'; only 'no' (no passkeys at all) disables it. 'maybe' lets the owner try,
and failures say where to look on Apple devices (`appleTip`: AutoFill &
Passwords → Passwords; Face ID & Passcode → Password AutoFill). Likely
cause on the owner's iPhone: passkeys kept in a third-party password app
without PRF, or Apple Passwords AutoFill off. Not yet confirmed on the
iPhone. `t5t`.

### 15 Nov 2026, evening (`sb-v29.3`)

1. **Tap to edit jumped away** (`note.js` click handler, `startEditing`):
   starting editing redraws the head, figures and details above the text,
   which moved the tapped words; a tap in a margin (no `posAtCoords`) put the
   cursor at the END. Now x is clamped into the text, focus doesn't scroll,
   and the tapped block is kept at the same screen y (`anchor`, checked again
   after the page layout frame). `t6r`.
2. **Indent for ordinary lines** (`rich.js` `Indent` extension, `indent()`):
   paragraphs and headings get `attrs.indent` 0..8 (2 em a step,
   `data-indent` + `margin-left`); lists keep sink/lift; Tab / Shift+Tab
   outside lists and tables; `drawRichText` draws it. An older app version
   drops the attribute (the line just shows unindented). `t6r`.
3. **Face ID on iPhone**: the owner reports an iPhone message about passkeys
   being stronger; asked for a screenshot (not changed in v29.3).
4. **Paper colour in Endless**: `paperColor` may now be 'white' too (null =
   never chosen). Endless with a colour: `#n-sheets.np-on` becomes one sheet
   (same token overrides as pages). PDF export of Endless notes stays white.
   `t6r`.
5. **Cut/copy/AutoFill menu at the top of the screen** (iOS's own menu):
   not reproduced; asked the owner for a screenshot and which device.
6. **Reopens on page 1 after switching apps**: locking (or iPadOS freeing
   memory) reloads the app, and typed notes kept no place. Now
   `savePlace`/`restorePlace` in `note.js` keep, per note in `localStorage`
   (`sb-note-place`, 200 notes, ids only): the top block on screen and its
   offset, or the page in Next page; saved on scroll (300 ms), when hidden
   and when leaving; restored after layout and re-applied for 2 s until the
   owner touches or scrolls. Handwritten notes already did this
   (`sb-last-pages`). `t6r`.

### 15 Nov 2026, night (`sb-v29.4`)

**"Issue 6 doesn't seem to be fixed"** (back to page 1 after switching apps
on the iPad). v29.3 only covered a reload. The real cause: while the app is
away iPadOS redraws it at other sizes (app-switcher pictures, e.g. portrait
820 px). Below 900 px a notebook hides its pane and, on the resize, closes
and remounts the note; the hidden note measured "scrolled to the top" and
saved that over the real place, then reopened there. Rules now:
- `note.js`: a place is saved only when the document is visible and the
  editor has layout (`laidOut()`), never during the quiet time after a
  resize or coming back (`quietUntil`; `Infinity` while hidden; a touch,
  wheel or key ends it). Going hidden saves once (`force`). Coming back or a
  resize re-applies the saved place (`applyPlace`, 80/350/900 ms).
- `inknote.js`: `rememberPage` ignores a hidden app or hidden note, follows
  the page in view (`onIndicator`), and coming back shows the remembered
  page if the pages moved. `pagestack.js` ignores scrolls while hidden.
- `t6r` hides the document, resizes to portrait and back inside a notebook,
  for a typed and a handwritten note (fails on v29.3). Not yet confirmed on
  the owner's iPad.

**Checkbox ticked while reading wasn't saved** (also `sb-v29.4`): Tiptap's
task item only changes the document when the editor is editable; with
`onReadOnlyChecked: () => true` the box changed on screen and nothing else.
`createRichEditor` now listens for the checkbox `change` while read-only and
sets `checked` on the node itself (`TaskIds` adds `doneAt`; `onChange` saves).
No need to tap Edit. `t6r`.

### 24 Nov 2026 (`sb-v29.5`)

1. **Labels the same size**: label tags were as wide as their names (54 to
   81 units). `labelDef` (stickers.js) now gives every tag one width: the
   longest of the owner's label names, between 92 and 140; a longer name gets
   smaller letters (`labelText`, down to 9) then "…". Labels already stuck on
   handwritten pages keep their placed size; `drawLabelTag` draws them from
   their own `w`/`h` so they don't stretch. `t6s`.
2. **Brush (copy formatting)** (`formatPainter` in toolbar.js, button
   `data-act=paint` in the typed-note props row, text boxes too): picks up
   the marks (bold, italic, underline, strike, textStyle, highlight) at the
   cursor/selection, plus the line style (paragraph/heading level) when the
   whole line or just the cursor was picked up. The next selection made
   (pointer up: 60 ms for mouse/Pencil, 800 ms for touch; else a selection
   steady for 800 ms) gets exactly that look; line style only on top-level
   lines selected whole. Double-tap keeps it on (`.locked`), tap or Escape
   stops it. `t6s`.
3. **"/" menu needed two taps on the iPad**: the menu was redrawn on every
   editor update (the tap hides the keyboard), and Safari drops a click when
   the touched element changed after touch start. Now it redraws only when
   the list changes and picks on pointerup (taps under 12 px; the following
   click is swallowed, `swallowClick`). `t6s` copies Safari's rule (fails
   on v29.4). Not yet confirmed on the owner's iPad.
4. **"Default 14 but new notes are 18"**: on this device new notes are 14
   (checked: plain, inside a notebook, after a reload). The likely cause is
   the settings conflict above (another device's copy with 18 won). Fixed
   with `mergeConfig`. Also: Title, Heading and Subheading size and colour in
   Settings (Default text). Not yet confirmed on the owner's devices: if it
   still happens, ask which device and where the note was made.

### 24 Nov 2026, later (`sb-v29.6`)

**"Default 14 but it still shows 18."** Typed notes, page view and Today
were 14 (checked again). The 18 was the size box in the toolbar of a text
box on a handwritten page: `inknote.js` passed `baseSize: TEXT_SIZE`, so it
always said 18 (the text itself was drawn at the default). Now `baseSize` is
the box's own size in typed terms and `sizeScale` = that / TEXT_SIZE converts
size marks (relative to TEXT_SIZE) to what is shown; − and + step from it
(`sizeOf`/`sizeMark` in toolbar.js). `t6s`.

### 25 Nov 2026 (`sb-v29.7`)

1. **Text size − / + by 1** (was 2), from 8 to 72, in typed notes, Today
   and text boxes (`toolbar.js`). `t6s`.
2. **Brush everywhere** ("only in typed notes"):
   - Today's note: brush in `mountFormatBar`.
   - Carrying across editors: the look stays `held` (module-level in
     toolbar.js) for 30 s after its editor closes. A painter made with
     `opts.whole` (text boxes, via `mountNoteBars(..., { brush })`) takes a
     held look on the whole box when it opens (empty box: stored marks);
     other editors open with the brush on. Text boxes also carry their own
     font/colour/size (`boxLook`/`applyBox` in inknote.js; sets `editGeom`
     so Done saves it, one undo step). So: brush in box A, tap box B.
   - Whiteboards (`board.js`): brush button in the selection bar for one
     text/sticky/shape/arrow/stroke (`pickBoardLook`); the next item tapped
     with the select tool takes colour (+ text size/bold, shape fill, arrow
     dash for the same kind; sticky colours only between stickies;
     strokes via `recolour`). Double-tap keeps it on; Escape stops; an item
     that can't take it leaves the brush on.
   `t6s`. Note: `t6s`'s Safari-click emulation must reset after one tap, or
   it swallows every later click in the test.

### 25 Nov 2026, later (`sb-v29.8`)

**"Labels same length when editing a text box, not when viewing."** Causes
and fixes (stickers.js, inkdraw.js, ink.js, notes.css):
- Overpass bold wasn't loaded when the live page canvas drew labels (a
  canvas doesn't make the browser fetch a font), so names were measured and
  drawn in a stand-in font. `labelFontReady()` loads it; on arrival the
  measurements reset and `sb-labelfont` makes `InkSurface` redraw.
- One letter size for all labels too (`labelLayout()`: width and size from
  the longest name), not only one width.
- Labels stuck on pages before keep height, place and turn but draw at the
  shared width (`drawLabelTag`), tap area to match (`sameLabelWidth` on
  `setPage`/`replaceData`; saved with the next change).
- In a text box being edited labels are 1.25 em tall (`.tb-rich
  .label-chip`), as drawn on the page, so they don't change size on Done.
`t6s`.

### 26 Nov 2026 (`sb-v29.9`, after a review the owner asked for)

Fixed from the review (`t6s` covers each):
1. **Brush only carries between text boxes**: `held` is set and taken only
   by painters with `opts.whole` (text boxes), for 15 s, dropped when the
   handwritten note closes (`dropHeldBrush`). Before, a typed note or Today
   opened soon after came up with the brush on and reformatted words
   selected there. `tryPaint` also skips a read-only editor.
2. **Brushing words in a text box changes only those words**: the box's own
   font/colour/size (`applyBox`) only on a whole-box paint.
3. **Whiteboard brush** only reaches text, sticky, shape, arrow, stroke.
4. **`swallowClick(x, y)`** drops only the click of the same tap (24 px,
   400 ms): a menu the "/" pick opened takes the next tap.
5. Today's size box shows the day's note size (`baseSize` from `textFor`).
6. Typed-note label chips redraw on `sb-labelfont`.
7. **Passphrase lock file from GitHub** (`vault.remoteKeyring`, called by
   sync): a new main wrap waits in meta `keyringPending` and is adopted only
   when a passphrase unlock opens it AND it decrypts this vault's settings
   (`keyFromPassphrase`, `opensVault`); a wrap that opens but isn't this
   vault's is dropped. Sealed wraps from elsewhere are taken, the previous
   one kept in `sealedPrev` as a fallback in `unlockSealed`. Before, someone
   with the GitHub token could swap the lock file and lock every device out.
   Touch ID unlock is unaffected (it holds the key itself); the pending one
   is tried at the next passphrase unlock. `unwrapRaw` refuses a work factor
   below 600,000 or above 6,000,000.
Still open from the review: see `sb-v30` below.

### 26 Nov 2026, later (`sb-v29.10`)

**One toolbar core** (`wireBars` in toolbar.js): Today's bar
(`mountFormatBar`) and the two rows of typed notes and text boxes
(`mountNoteBars`) keep their own layouts but share the button actions,
refreshing, the brush and teardown. `kind` gives what differs (style list,
Insert items, Record, short list names, quick colour swatches via `extra`,
extra refresh). Found while merging: Today's bar never removed its handlers,
and `today.js` remounts it on the same `#t-bar` each time the note gets
focus, so after one hide and return every toggle (Bold...) ran twice and
undid itself; `destroy` now removes them. `t6s`.

### 3 Dec 2026 (`sb-v30`: whole-app review fixes, safety, Safari testing)

Review (standards + spec passes) fixes:
- `vault.moveBlocked`: handwritten notes and whiteboards can't go into a sealed
  notebook unsealed (only typed notes were checked).
- `linkNotes`/`unlinkNotes(a, b, { auto })`: auto-links don't touch
  `updatedAt` (lists reordered, sync clashes lost real edits); all link,
  OCR (`ocr.js`) and highlight-count saves use the function form.
- `unlockSealed` runs `purgeBin` (sealed binned items were never purged while
  locked). Sealed notes keep no place (`util.keepRecent`, shared by note.js
  and inknote.js) and are left out of Markdown export.
- `sw.js`: transformers bundle in the `sb-ai` cache (offline AI broke after
  each update); `OCR_CACHE`/`AI_CACHE` names to rename when vendor libs change;
  512 icons in SHELL. Small: view contracts (review/ask), label colour button
  names, `MARK_MIN/MAX` in fonts.js, PDF title font via `fontCss`, `uid()` for
  conflict copies.
Safety (owner's "section 1"):
- **Recovery code** (`crypto.newRecoveryCode`, `normRecoveryCode`;
  `vault.makeRecoveryCode`, `recoverWithCode`, `adoptKeyringWithCode`):
  128-bit Crockford code wraps the data key (`keyring.recovery`, synced in
  keyring.json, taken from other devices in `remoteKeyring`). Settings →
  Security makes it (passphrase), shows it once (Print/Copy; print shows only
  the sheet). Unlock screen and join form: code + new passphrase (main
  rewrapped, keyringDirty, `opensVault` check).
- **Passphrases**: new ones 14+ characters or 4+ words (`passphraseStrength`).
- **Sync health** (`sync.syncNotices`, `tokenExpiresAt`): token expiring in 7
  days (date in sync settings `expires`, or GitHub's
  `github-authentication-token-expiration` header if readable) and no sync for
  3 days; shown on Today (`#t-notices`) and in Settings.
Safari engine (owner's "section 2"): see Testing. Fixed with it: taps on
toolbar buttons, menu items and page buttons were dropped in WebKit
(`pointerdown` preventDefault now mouse-only in `wireBars`, `popover`,
`pages.js`). Not yet confirmed on the owner's iPad. `t6t`.
Still open: settings merge per group; crafted Claude reply and sealed
suggested links; replay of older records by someone with the token;
rename/move/seal code repeated in inknote.js and board.js (`moveBlocked`
shared now).

### 4 Dec 2026 (`sb-v30.1`: UI review, items 1 to 9)

The owner asked for a UI review and then fixes 1 to 9 (10, label outlines in
dark mode, left for later):
1. One page width (`.page` max 880 px) for every list screen; `.shelf-page`
   and `.tasks-page` overrides removed (titles jumped sideways).
2. Typed notes: top bar and both toolbar rows line up with the text
   (`.note-bars` stretch, `.note-top` margin 0); rows that scroll fade at the
   end with more (`wireBars` `fades()`, `.fade-l/.fade-r`).
3. `.field input[type=date]` styled like other boxes.
4. Note name 40 px (34 on phones), clearly above an in-note Title line.
5. Today's Add is primary like Tasks'; Tasks' input in the UI sans;
   `.quick-task .btn` as tall as its box; header selects as tall as buttons.
6. Side menu icons in a 22 px slot; Inbox count plain like the others.
7. Checklist words start 1.5 em in, like bullets.
8. Map: `fitView` leaves room for the Connections key on wide screens
   (`handlers.leftInset`).
9. Contour cover title `max` 122 so names stay clear of the rings.
Screens compared before and after at iPad and phone sizes.
Also found by the WebKit run: Safari draws borders (`.tp-push`) in whole
pixels, so fractional page pushes drifted down a long typed note until a
heading crossed a page's bottom margin; `flow()` now rounds each push up to a
whole pixel. `t6o` (WebKit), `t6u`.

### 10 Dec 2026 (`sb-v30.2`: independent review, items 1 to 5 and 8)

The owner asked for an independent expert review, then said "Okay" to fixing
1 to 5 and 8 (all about not losing notes). Item 1 was reproduced first: the
iPad typing in a note saved over a line the computer had synced meanwhile.
1. Open editor never saves over another device's change (`editguard.js`).
2. Removals from the GitHub copy go to Recently deleted, 21+ wait for the
   owner (`keepRemoved`, `removalsHeld`, `views/notices.js`).
3. Cut-short GitHub tree read per folder (`mockgh.truncate_after`).
4. Sealed conflicts wait while sealed notes are locked.
5. Updates wait and never mix versions (`sw.js`, `appupdate.js`).
8. Save on hide, sync at once while hidden.
Also: a conflict copy of a daily note is no longer a second daily note;
hiding the side panel while writing gives the text more room again
(`body.focus .note-page` 1040 px; 30.1's one page width had made it 880 like
everything else, and `t5n ipad` had failed since); the switch to a waiting
version is asked again every 2 s and, if still waiting after 8 s, the page
reloads, which lets it take over (`appupdate.switchNow`/`stuck`; Chromium left
it waiting in about 1 t6w run in 4). The Safari-engine set wasn't run this
time: this session's network blocked Playwright's WebKit download.
Tests `t6v` (two devices), `t6w` (updates on a copy of the app, port 8767).
Still open from the review: 6, 7 and 9 were done in `sb-v30.3` (below);
10 no automatic test runs, 11 very large files, 12 a safety checklist on
Today.

### 11 Dec 2026 (`sb-v30.3`: performance and long-term review, items 1 to 4)

The owner asked for a review focused on performance, user experience and
long-term use; measured with 10,000 typed notes and 1,240 written pages
(scratch scripts, ideas in the reply). Speed was fine everywhere; what grows
with years of handwriting wasn't. Owner said "ok" to 1 to 4:
1. Sync reads each file's details, not every page (`filemeta`, see Sync).
   Before: 212 MB read every 3 minutes at 1,240 pages.
2. Backup v2 (`exportBackup`): a header line (format, v 2, keyring) then one
   JSON line per record (`r`) or file (`f`), built into Blobs a file at a
   time; `restoreBackup(fileOrText)` reads lines as a stream (`eachLine`),
   checks the passphrase on the header before writing, writes in batches;
   v1 (one object) still restores. Markdown export streams into the zip
   (fflate `Zip`, pictures stored, Markdown deflated). Before: one 283 MB
   string, and every page picture held at once.
3. The note being written is held (see Sync). Status line: "Saved here. The
   open note syncs when you leave it".
4. `navigator.storage.persist()` after each unlock until granted (Settings
   already showed space used and whether protected; the review wrongly said
   it didn't).
Test `t6x`. Ideas from the same review, not built yet: conflict copies with
"Compare" side by side and "Keep this one"; "Copy details for Claude" for
reporting problems; staying unlocked within the auto-lock time after iPadOS
closes the app (owner's call: less strict); drawing the next handwritten page
in advance (worst 0.24 s per screen on a fast computer; ask whether the iPad
stutters); Inbox in batches. Review items still open: 10 automatic test runs,
11 very large files, 12 a safety checklist on Today.

### 16 Dec 2026 (`sb-v30.4`: hands-on review, A1 to A8 plus 9, 10, 14, 15, 16)

The owner asked for a hands-on review as an app reviewer, UI expert and
note-taker (every feature used at iPad and phone sizes), then said "Okay" to
A1 to A8 plus 9, 10, 14, 15 and 16. All in `t6y`:
1. **All notes showed 1, 2, 3 as previews**: `notes.js` passed `.map(row)`,
   so the list position went in as `row`'s second argument (`passage`).
2. **Eraser skipped lines on a fast swipe** (`ink.js`): the erase drawing
   keeps the last spot and checks points every `max(2, size × 0.3)` along
   the way (at most 200 a move); `eraseAt` also hits a stroke whose segment
   passes within reach (not only its points). Precise mode splits a
   segment-only hit on `densifyFlat(pts, rr/3)` (not `densify`, which is the
   shapes' one) and keeps the stroke untouched if nothing was cut.
3. **Previews showed raw formatting**: `snippet()` (see Tech and conventions).
4. **Lasso bar off screen in a notebook**: `fitBar()` keeps `.sel-bar` inside
   the visible `.ink-scroll` (moved left; `compact` = icons only when the
   words don't fit, with `tooltips(bar)` so press and hold names a button).
5. **A [[link]] to a missing note offers to make it**:
   `ui.openLinkedTitle(title, from, navigate)` (typed notes and Today): a
   confirm sheet, then a new note in the same place (region, inbox,
   notebook, section, sealed; a daily note's go to the inbox), linked.
6. **`==text==` from Markdown** (Obsidian notes, Claude's replies) becomes a
   highlight (`markdown.js`, inline extension `mark`).
7. **Cut-off text**: a handwritten note's subtitle starts with "Page N of M"
   (`subLine` in inknote.js, then notebook › section); the typed note's
   save status says "Saved" (was "Saved on this device"); a failed save
   says "Not saved" plus a toast.
8. **Plain error messages and out of space**: `plainError` used in every
   screen's toasts; a failed ink save is queued again (not dropped).
9. **Capture pinned** at the bottom of the iPad side menu (`.side-foot`
   sticky).
10. **Search leads with meaning** when nothing matches exactly
    (`#nq-count` "No notes with these exact words, N close in meaning", the
    meaning list first with "Close in meaning to your words"; `#nq-empty`
    only when nothing at all is found).
14. **A new notebook's region follows its name** (`organiser.regionForName`:
    meaning vectors against each region's examples when search by meaning
    is on, else words; "Picked from the name"; never overrides the owner's
    own pick).
15. **Settings jump menu** (`.set-jump` chips) and "Refresh search by
    meaning" (was "Rebuild the index").
16. **Notebooks hint** names PDFs, Word, PowerPoint and pictures.
Tests whose subtitle checks moved to "Page N of M": t5q, t5r, t5y, t6q, t6r.
Not chosen for 30.4 (offer again later, let the owner pick): 11 `#words`
become tags (and one name for tags/labels), 12 dates in a task set its due
date, 13 suggest a handwritten note's name from its first line, 17 one row
of tools while reading a typed note on the phone, 18 templates, 19 iPad
keyboard shortcuts (⌘K, ⌘N), 20 a drawn box at a line's start becomes a task.
Seen, not changed: nonsense searches still get "close in meaning" results.

### 16 Dec 2026, later (`sb-v30.5`: the rest of the hands-on review)

The owner said "Ok start on 30.5" after 30.4: the review items not in 30.4
(11 to 13, 17 to 20), all built; `t6z` covers each.
1. (11) **#word becomes a label**; "Keywords" for `n.tags`, "labels" in the
   search box (see "#labels" above).
2. (12) **Dates written in a task set its due date**, with Undo in the
   message (`toast(msg, { action })`, a button; see "Dates in words").
3. (13) **Name from the first written line**: `inknote.js` `drawNameTip`
   (`.name-tip` in `#iv-host`) for notes titled `Notes, …`/`Pictures, …`,
   first line of page 1 with 3+ letters; × remembered per device
   (`sb-name-tips`, ids only).
4. (17) **Phones: one tool row while reading** a typed note (CSS:
   `body:not(.editing) .note-bars #n-fprops`). The words still don't move
   when editing starts (t5l's rule from Round 3): `startEditing` scrolls by
   what the row added (`scrollKeep`, also used by the tap anchor), adding
   `.edit-room` at the end of a short note (removed on Done). t5m and t6u
   press Edit on phones before using the second row.
5. (18) **Templates** (`js/templates.js`, in SHELL): Meeting, One-on-one,
   Weekly review, Lecture, Project, Book or article, offered in `#n-tpl`
   under an empty typed note while editing (`drawTemplates`). A new note no
   longer moves the cursor to the title if the editor already has it.
6. (19) **Keyboard shortcuts** (`app.js` `startShortcuts`): ⌘/Ctrl+K
   search (#/notes, `#nq` focused), ⌘N or ⌘⌥N new typed note (in the
   notebook shown), ⌘/ the list (`.keys`). Chromium keeps ⌘N/Ctrl+N for
   itself, hence ⌘⌥N; whether Safari on iPad passes ⌘N to a Home Screen app
   is for the owner to confirm.
7. (20) **Drawn boxes are tasks** (see "Drawn checkboxes").
The Safari-engine set couldn't run (download blocked in this session).

### 18 Dec 2026 (`sb-v30.6`: tables)

The owner asked: (1) tables in notes were only 3 columns and needed easy
adding of rows and columns, "check across all, including handwritten";
(2) sums in tables ("col A is $5, col B is $3, col C shows the difference
for all rows"); (3) adding to Second brain from the browser like Notability.
Built (see "Tables and sums" above):
1. Typed notes, Today and text boxes (one editor): a size grid on Insert >
   Table; Row, Column, Work it out, ⋯ under the table while in it; column
   letters. Handwritten tables: Add row and Add column in the selection bar.
   Whiteboards have no tables (not asked; offer if wanted).
2. Sums: typed (=B-C, copied down, totals, answers in exports) and
   handwritten (numbers written in cells read on the device).
3. Browser: built (a bookmark for computers, Paste link in Capture, the
   Android share menu), then taken out before release at the owner's word
   ("Then i dont need this"): it saved only the link, not the page, since the
   app talks to GitHub alone. The way to keep a whole page: Safari screenshot
   > Full Page > Save PDF to Files, then Mark up a document. The iPad share
   sheet only lists App Store apps. Don't bring it back unless asked (it's in
   commit 0617747 if wanted).
4. Then: "format, decimal, formula to show as %" and "consider excel
   functions and see anything on table to be added": Show answers as (as it
   comes, number, money, percentage) and Decimals per column, Excel-style
   functions (SUMIF, COUNTIF, AVERAGEIF, IF, AND/OR/NOT, MEDIAN, PRODUCT,
   COUNTA, ROUNDUP/DOWN, MOD, POWER, SQRT, & for words) with the list in Work
   it out, and Sort rows by this column (⋯). Not built (offer later): column
   widths, moving rows by dragging, freezing the header, charts.
5. Button names (owner: "explore if should include more tooltip esp for the
   top section ... professional wordings, clean and sharp"): an audit of
   every screen found the typed note's and whiteboard's top bars, the typed
   colour dots, Today's search, the map's sync button and Tasks' date button
   without names on press and hold (the phone's back arrow on handwritten
   notes and whiteboards had no name at all), and long instructions as
   names. Now short names everywhere, shortcuts and a few second lines, the
   same bubble with a mouse (see "Button names" under Tech and conventions).
   Labels renamed: "More actions" -> "More", "Link to another note" -> "Link
   a note", "All pages"/"Pages and layout" (top bar) -> "Pages", "Export as
   PDF" -> "Export" (menu items keep their longer words).
Also: Capture's save error goes through `plainError`. Tests `t7a`, `t7b`.

### 19 Dec 2026 (`sb-v30.7`: tables you can shape, QA pass)

The owner asked: "30.7 - 1) build the enhancements u proposed, 2) u are a
expert QA tester, review it, 3) you are a high expectation consumer,
suggest any other enhancement.. I want to stop making enhancements after
30.7 for a while". Built (see "Tables and sums"): column widths (typed and
handwritten), moving rows (typed; ↑ ↓, chosen over dragging rows because a
drag inside an editable table fights text selection on the iPad), tables on
whiteboards with sums. Not built: freezing the header, charts, moving
handwritten rows (lasso the writing instead), column widths on whiteboard
tables (even).
QA pass found and fixed: moving a row could push it below a total row (it
then left the total); Tab into a whiteboard cell added to its words instead
of replacing them; a broken whiteboard sum showed "?" with no reason and
was copied down; Make columns even (and fitting a wider table on the page)
moved the lines but not the writing in a handwritten table; a new
whiteboard table ran off a phone screen; ten whiteboard tools didn't fit a
375 px phone (they now share the row). The owner said to pause new
features after this: offer the consumer suggestions in `docs/HANDOFF.md`
only when they ask. Test `t7c`; `t7a` counts six buttons under a table.

## Ideas noted, not requested

- Confirm on a real iPad: Touch ID unlock, and writing with the Pencil across
  a page break in the continuous view (tests use a virtual authenticator and
  a mouse).
- Inbox and Today render everything at once, which is fine up to a few hundred
  items; show rows in batches as you scroll, as `notes.js` does, if it ever
  matters.
- Reading Notability's own `.note` files (actual ink, not pictures) would need
  a binary-plist parser and real sample files.
