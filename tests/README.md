# Tests

End-to-end tests with Playwright (Python) driving Chromium against a local copy
of the app. Each test starts a fresh vault (passphrase `harbour lights fold four`),
does what a person would do, and checks the result. Phone (390×844) and iPad
(1180×820) sizes where it matters.

## Setup (once)

```
pip install playwright
python -m playwright install chromium
```

The handwriting test (t5h) draws letters from the Hershey fonts:

```
mkdir -p dl/hershey && npm pack hersheytext@2.0.0 && tar -xzf hersheytext-2.0.0.tgz -C dl/hershey && rm hersheytext-2.0.0.tgz
```

## Run

`./runall.sh --webkit` runs the screens used most in Safari's engine (WebKit), as on iPad and iPhone. Setup once: `python3 -m playwright install webkit` and `python3 -m playwright install-deps webkit`. Any single test: `SB_BROWSER=webkit python3 t6t.py`. Headless WebKit has no clipboard permissions, no mouse wheel at phone size and no CDP, and draws pictures inside PDFs blank in the page, so PDF checks read the file in Python (`dbg.pdf_pixels`, needs `pypdfium2`).

```
cd tests
./runall.sh                  # everything, about 20 minutes; results in runall.log ([0] = passed)
./runall.sh "t5r.py ipad"    # one or a few
python3 t5r.py phone         # one test directly (needs the server: python3 serve.py .. 8765)
```

`runall.sh` starts `serve.py` (a no-cache static server with the right types for
.mjs/.wasm) on 127.0.0.1:8765 if nothing is there. Screenshots land in
`shots*/` (ignored by git); look at them when changing layout.

## What's here

| Test | Covers |
|---|---|
| test1-3, smoke4, t4a-t4e | First run, notes, capture, regions, sync (t4c: two devices against `mockgh.py`), conflicts |
| t5a-t5f | Notebooks, handwriting, recordings and transcription (`jfk.wav`), scanning (`scanphoto.jpg`), whiteboards, table views |
| t5g-t5l | Toolbars, typed notes, colours, dark mode, page layout steadiness |
| t5m | Organiser (uses `calib.py` sample notes), colour palettes, app version |
| t5n, t5p | Focus mode, coloured links, map connections and themes, mini-map, weekly card, auto-link |
| t5o | Mark up a PDF (`sample.pdf`), laser pointer |
| t5q | Speed: map library loaded on demand, map rests when still, long PDFs keep memory flat, page turning, reopen at last page |
| t5r | Continuous view (pages one under another) |
| t5s | Notebook covers and collections; long names fit on two lines |
| t5t | Touch ID / Face ID unlock (virtual authenticator on `localhost`) |
| t5u | Bringing in many PDFs / a zip (Notability) |
| t5v | Sync in batches within GitHub's limits |
| t5w | Notes close in meaning: kept lists match a full recompute (real model) |
| t5x | Zoomed in on a handwritten page: scroll and drag to its far left and right edges |
| t5y | Sharp PDFs: the PDF is kept, zoomed text is crisp, exports keep the original pages |
| t5z | Pinch and wheel zoom follow the fingers / pointer, up to 6x; the zoom label fits the page again |
| t6a | Default text in Settings (font, size, colour) in typed notes, Today, text boxes, whiteboards and PDF export |
| t6b | Recently deleted: notes, boards and notebooks kept 30 days, put back (with links and files), delete now, empty, purge |
| t6c | Today's "From your notes": on this day in past years, and one older note worth another look |
| t6e | Two notes side by side: picker, writing on each side, shared pens, resize, swap, close, remembered pair, Beside |
| t6f | Invisible bar on the top edge that stops iPadOS blurring the top bar: full width, on top, paints nothing, taps go through |
| t6g | Notebook lists newest first (sub-notes too); tap a typed note's title to change it, again and again, in the notebook pane and on its own; a text box dragged out on a handwritten page sits where drawn and wraps inside it (long words too); a tapped box stays on screen when zoomed in |
| t6h | Emptying Recently deleted on one device (two devices, mock GitHub): it syncs by itself within seconds, at once if the app is put away, page files go too, and the other device's Recently deleted empties at its next sync |
| t6i | Text boxes move with the text tool (drag; a tap still opens one) and by their grip while typing, saved and undoable; pictures pasted with Ctrl/Cmd+V or Paste a picture land in typed notes (cursor, or the end while reading), Today's note, handwritten pages and whiteboards, never opening Capture; nothing replaced |
| t6j | Menu numbers ("N due" on Today and Tasks, tasks left, a line per region, labels, highlights; they follow a tick), Tasks by region (one region from the menu), 25 region colours in a grid, Contents (headings, reading times, you're here, jump, top, end) and Pages (printed pages, tap to go) in a long typed note, on its own and in a notebook |
| t6k | A typed note inside a notebook on a wide iPad (1376 px) stays centred; the Outline shows only outside notebooks |
| t6l | How pages show, per handwritten note or PDF markup: Scroll down / Next page / Endless (not for PDF or photo pages), labelled Pages button on iPad, Pages and layout in the ⋯ menu, Add page in both views, view choice doesn't change when the note was edited |
| t6m | Word and PowerPoint reader on the device (`js/docread.js`): headings, lists, tables, pictures, page breaks; slides, titles, picture positions, tables, PowerPoint sections; a read Word file opens as a typed note and lays out as pages |
| t6n | Word, PowerPoint and pictures turned into pages to write on (`js/docpages.js`): A4 Word pages honouring page breaks, wide slide pages, picture pages, sections on the right pages, searchable text, no stray stored files |
| t6o | Pages in typed notes: Scroll down / Next page / Endless per note, text flowing onto the next page, Add page here and Insert > New page, Backspace removes a page break, Contents and Pages view use the real pages, PDF export has the same pages, the choice doesn't change when the note was edited, Today's note stays endless; re-pagination time on a 30-page note |
| t6p | 15 fonts: the menu lists them, each new one works as default text and in a text box, and nothing is fetched from anywhere else |
| t6r | Typed notes (15 Nov): tapping text to edit keeps it in place and a margin tap lands on its line; Indent more / less and Tab for ordinary lines (and in PDF drawing); paper colour in Endless; the note reopens where you were reading after a reload, in Scroll down and Next page |
| t6q | Mark up a document: the sheet, Word / PowerPoint / picture / PDF-with-bookmarks imports, several at once, unsupported files, cancel leaves nothing behind, Contents in handwritten notes (sections, You're here, survives adding pages), search finds document words |
| t6d | Highlights: words under neat and sloppy highlights (PDF, handwriting, typed), colours, remove a slip, lasso "Add to highlights" |
| t6s | Labels all one width; text size steps of 1; the brush copies formatting (once, or kept on) in typed notes, Today, from one handwritten text box to another and on whiteboards; one tap picks from the / menu even when it redraws under the finger; Title/Heading/Subheading size and colour from Settings (new notes, dark mode, PDF); settings changed on two devices merge per setting |
| t6t | Whole-app review fixes (sealed notebook moves, auto-links not marking edits, sealed bin purge, no reading place or Markdown export for sealed notes, offline AI file), longer passphrases, recovery code (Settings, unlock screen, new device), sync notices on Today, one-tap toolbar and menu buttons with touch |
| t6u | Layout from the UI review: one left edge for every screen, typed-note toolbars lined up with the text (and fading when they scroll), note name above Title lines, checklists in line with bullets, side menu names in one line, the token date box rounded |
| t6v | Nothing lost between devices (two devices, `mockgh`): an open typed note or Today's note shows the other device's change, or keeps both as a conflict copy; notes missing from GitHub kept in Recently deleted and put back with pages; 25 at once held (Keep them / Remove here too); a cut-short file list (`truncate_after`); a sealed note changed on both while locked; words typed as the app is put away |
| t6w | App updates on a copy of the app (port 8767, links to the real files): a 30.1 device gets the bar; a newer version waits (old files kept, Settings shows the running version, Later keeps working); locked, it switches by itself |
| t6x | Years of notes: an older device's file list gets its details list; sync reads only the changed page (never all); a handwritten note being written goes up on leaving, Sync now or putting the app away, not at every pause; the backup is one line per note or file and restores (an old-style one too); the Markdown zip is streamed with every page picture; each unlock asks for protected storage |
| t6z | 30.5: #word becomes a label (new ones in an unused colour, Backspace puts it back, unused ones go), Markdown `#Name` of a label; "labels" and "keywords", no "tags"; dates in a checklist item set its due date with Undo, and in the Tasks box; a handwritten note offers its first line as its name (take or ×); one tool row while reading on a phone; templates fill in headings and title; ⌘K, ⌘N (⌘⌥N), ⌘/; a drawn square starts a task (a circle doesn't), ticked from Tasks with a drawn tick and unticked |
| t7a | 30.6: Insert > Table size grid; Row, Column, Work it out under a typed table and column letters; `=B-C` shows $2, is copied down (Undo), new rows get it, Work it out fills a column and adds a total row; Markdown has the answers; the sums engine (money, %, errors); handwritten tables: Add row, Add column, Work it out (column choice, A − B, total row) with the reading stubbed, answers update after more writing; Show as (money, 2 decimals), sort by a column, decimals on a handwritten table; Excel-style functions (SUMIF, COUNTIF, IF, MEDIAN, ROUNDUP, &, curly quotes) |
| t7b | 30.6: every button at the top of each screen has words or a name; iPad: hover shows the name after a moment, with the shortcut (Bold, Undo, Search, whiteboard tools) and a second line for Copy formatting, nothing for buttons whose words say it, gone on moving away, a click or another screen, the next one at once along a row; phone: press and hold names the whiteboard's back arrow without going back |
| t7c | 30.7: typed tables: a handle on each column line widens the column (kept on every cell, merged ones too), ↑ moves a row and its single-cell sums follow (=B3-C3 → =B2-C2), the header and ends say so, Make columns even; handwritten: dragging a column line widens it and moves the later columns' writing, Undo and Make columns even; whiteboards: Table tool, Tab and Enter between cells, =B-C copied down, Add row carries it, Add column, table menu moves a row (Undo), corner widens, the board's picture draws it |
| t6y | Hands-on review fixes: All notes previews are words (not 1, 2, 3) without raw marks; a fast eraser swipe erases every line it crosses (whole and precise); the lasso bar stays on screen in a notebook (icons only, named on hold); a link to a missing note offers to make it, linked; `==text==` from Markdown is a highlight; the page number leads the handwritten subtitle and the save status fits; errors in plain words; Capture stays in the side menu; search leads with close-in-meaning results; a new notebook's region follows its name; the Settings jump menu and wording |

Helpers: `dbg.py` (`run(steps, vp, mob)` creates a vault and runs steps; `SB_BASE` points it at another copy of the app),
`mockgh.py` (in-memory GitHub Git Data API), `calib.py`, `hershey_ink.py`
(handwriting-like strokes).

`perf/`: speed measurements, not pass/fail. `scale.py 10000` (10,000 notes),
`perf.py` (startup, unlock, map, long PDF), `startup.py` (scripts loaded before
unlock), `prof*.py` (CPU profiles), `covershot.py all` (renders every cover).
