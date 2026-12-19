# Second brain: product specification

**Version 30.7** (app release `sb-v30.7`) · **19 December 2026**

## Version history

| Version | Date | What changed in this document |
|---|---|---|
| v30.7 | 19 Dec 2026 | Tables you can shape: column widths (drag a column's line, typed and handwritten, kept in PDFs; Make columns even), moving a typed table's rows up and down with their sums following, and tables with sums on whiteboards. A QA pass fixed six problems (a row moved below a total, Tab into a whiteboard cell, broken whiteboard sums, handwriting left behind when columns are made even, a new whiteboard table off a phone screen, whiteboard tools on small phones). New features pause after this release. |
| v30.6 | 18 Dec 2026 | Tables that grow and work things out, everywhere tables appear: choosing a table's size when inserting it; adding rows and columns from a bar under the table (typed notes, Today, text boxes) and from a handwritten table's options; sums in table cells like a spreadsheet (=B-C in every row, totals), with answers in exports; handwritten tables that read the numbers written in them and fill in a column's answers and a total row; answers shown as money, number or percentage with chosen decimals; Excel-style functions (SUMIF, COUNTIF, AVERAGEIF, IF, AND, OR, MEDIAN, ROUNDUP and more); sorting rows by a column. Short button names at the top of every screen, with keyboard shortcuts and the same bubble on hover and press and hold. |
| v30.5 | 16 Dec 2026 | The rest of the hands-on review: typing #word makes a label (and "keywords" replaces "tags"); dates written in a task ("by Friday") set its due date, with Undo; a handwritten note offers its first written line as its name; one row of tools while reading a typed note on a phone; templates for meeting notes, one-on-ones, weekly reviews, lectures, projects and reading; keyboard shortcuts (⌘K search, ⌘N new note, ⌘/ the list); a square drawn at the start of a handwritten line is a task. |
| v30.4 | 16 Dec 2026 | Fixes and polish from a hands-on review of every feature (as an app reviewer, UI expert and note-taker): All notes previews show words (they showed 1, 2, 3) without raw marks; a fast eraser swipe erases every line it crosses; the lasso bar stays on screen inside a notebook; a link to a note that doesn't exist yet offers to make it; highlights in Markdown from other apps come in as highlights; the page number leads a handwritten note's subtitle and the save status no longer gets cut off; errors in plain words, with a clear out-of-space warning; Capture stays in the iPad side menu; search leads with notes close in meaning when nothing matches exactly; a new notebook's region follows its name; Settings gets a menu of its parts. |
| v30.3 | 11 Dec 2026 | Built to last years of handwriting, after a review of speed and long-term use (measured with 10,000 typed notes and 1,240 written pages): sync reads only what changed instead of every page each time; backups and the Markdown export are written a file at a time instead of all at once in memory; a handwritten note or whiteboard you have open goes to GitHub when you leave it (or every 5 minutes), not after every pause, so the GitHub copy grows about as fast as your notes; the app asks the device to protect its storage. Speed baselines updated. |
| v30.2 | 10 Dec 2026 | Fixes from an independent review, all about not losing notes: typing in a note no longer saves over a change made on another device (both are kept); notes missing from the GitHub copy are kept in Recently deleted instead of vanishing, and 21 or more at once wait for the owner's say; a cut-short file list from GitHub can't look like deletions; a sealed note changed on two devices waits until sealed notes are open; app updates no longer mix old and new files; words typed just before leaving the app sync at once. Also: hiding the side panel while writing gives the text more room again (lost in v30.1). |
| v30.1 | 4 Dec 2026 | Layout polish after a UI review: one page width on every screen, typed-note toolbars lined up with the text (no cut-off buttons), a clearer note title, matching buttons and boxes, an even side menu, checklists in line with bullets, the map's key no longer covering a region, cover titles clear of the artwork. Also: in Safari a long typed note shown as pages could let a heading slip a pixel past a page's bottom margin (moves are now whole pixels). |
| v30 | 3 Dec 2026 | Fixes from a whole-app review (sealed notebooks, auto-links, sealed items in Recently deleted, offline AI after updates, sealed notes out of Markdown export and reading memory). Recovery code; longer new passphrases; warnings before the GitHub token expires and after three days without sync. Tests also run in Safari's engine, which found and fixed taps on toolbar buttons and menus being lost. |
| v29.10 | 26 Nov 2026 | Today's formatting bar and the note toolbars share one set of button actions. Fixes Bold (and the other on/off buttons) in Today's note doing nothing after its bar had hidden and come back. |
| v29.9 | 26 Nov 2026 | Fixes from a code review: the brush only carries from one text box to the next (it no longer comes on by itself in other notes), brushing some words changes only those words, the whiteboard brush skips frames, pictures and cards, a menu opened from / takes the next tap, Today's size box shows the note's size; a changed passphrase lock file from GitHub is only used once it opens this vault. |
| v29.8 | 25 Nov 2026 | Labels on handwritten pages look the same as while editing: one width and one letter size for every label (also labels stuck on before), drawn once their font has loaded. |
| v29.7 | 25 Nov 2026 | Text size − and + go one step at a time; the brush (copy formatting) also works in Today's note, from one handwritten text box to another, and on whiteboards. |
| v29.6 | 24 Nov 2026 | The size shown in the toolbar of a text box on a handwritten page is the box's real size (it always said 18, whatever the default); − and + step from it. |
| v29.5 | 24 Nov 2026 | Labels are all one width; a brush copies formatting onto other words; one tap picks from the / menu on the iPad; Title, Heading and Subheading get their own size and colour in Settings; settings changed on two devices before a sync are merged setting by setting (a default size chosen on one device could be lost). |
| v29.4 | 15 Nov 2026 | A note keeps its place when you switch apps on the iPad (iPadOS redraws a hidden app at other sizes, which used to reset the note to page 1); typed and handwritten notes. A checkbox ticked while reading (without Edit) is now saved. |
| v29.3 | 15 Nov 2026 | Typed notes: tap to edit stays where you tapped; Indent more / less (and Tab) for ordinary lines; paper colour in Endless; a note reopens where you were reading after the app reloads. |
| v29.2 | 15 Nov 2026 | Touch ID / Face ID switch in Settings can be used even when the device doesn't confirm support (it was greyed out on the owner's iPhone); failures say what to check on iPhone and iPad. |
| v29.1 | 15 Nov 2026 | Written from `sb-v29.1` (v29 was not released on its own). Default text: size 12 added, and a change now applies only to notes made after it; existing notes keep the default they were made with. |
| v29 | 15 Nov 2026 | Typed notes shown as pages get a paper colour (White, the default, Ivory or Dark), kept in PDF export; on the unlock screen a tap on Unlock with Touch ID or Face ID now always starts a fresh try (the try made on opening could hang on iPhone and leave the button greyed out). |
| v28 | 12 Nov 2026 | Written from `sb-v28`. Mark up a document now works for PDF, Word, PowerPoint and pictures, with Contents made from their sections; Add a document inside a handwritten note; several pictures become one note with a page each; pages in typed notes (Scroll down / Next page / Endless, text flows on, Add page / New page); 15 fonts; new home screen icon; saves of one note kept in order (fixes a page setting flipping back); code review by two reviewers. |
| v27 | 12 Nov 2026 | First spec, written from `sb-v26`. In v27: typed notes no longer pushed right inside notebooks on wide iPads; per-note page view (Scroll down, Next page, Endless) for handwritten and PDF notes; Word and PowerPoint reader (import screens to follow); this spec. |

*(Later versions add a row here. See "How to update this document" at the end.)*

## Summary

Second brain is a private, encrypted notes app that the owner uses every day, mostly on an iPad with Apple Pencil, also on an iPhone and a computer. It holds typed notes, handwritten notes (Notability-style), PDFs, Word, PowerPoint and pictures to write on, whiteboards, and notebooks with covers. A map shows how notes connect (like Obsidian). Small AI models on the device file notes, find related ones, read handwriting, transcribe recordings and read text in pictures. Notes sync between devices through a private GitHub repo.

Three promises shape everything:

1. **Only the owner can read the notes.** Everything is encrypted on the device before it is stored or synced. Nothing goes to third parties.
2. **It works by itself.** The organiser files notes and the map assistant links them. The owner should need as little effort as possible.
3. **It works offline.** No server, no build step, no account other than GitHub for sync.

This document records the problems the app solves, what it must do (requirements), and how it is built. It is written for the owner (plain words) and for future developers and AI sessions (precise, with file names).

How to read it: section 1 is why, section 2 is what, section 3 is how, section 4 is the vocabulary. The *status* columns say whether something is done (and in which version) or planned.

Sources: `CLAUDE.md`, `README.md`, `docs/HANDOFF.md`, `docs/research/2026-11-06-feature-ideas.md`, `tests/README.md`, the git history and the code. Items marked "Planned" or "In progress" are not in the app yet.

---

## 1. Problem statements

### 1.1 Why the app exists

| ID | Problem (in the owner's terms) | Who it affects | Why it matters | Status |
|---|---|---|---|---|
| P-01 | "What I upload should only be available to myself." Ordinary notes apps keep notes on someone else's server. | The owner | Notes hold private plans, money, health and work. Security is the owner's first rule. | Solved (v1 on): encrypted on the device, ciphertext only in sync, no third parties |
| P-02 | Notes get lost across devices: a thought on the phone, a lecture on the iPad, a report on the computer. | The owner, all devices | One place everything lands means nothing is forgotten. | Solved: sync through a private GitHub repo |
| P-03 | Writing by hand with the Pencil is the main way of thinking, as in Notability. Typed-only apps do not fit. | The owner, iPad | Handwriting, PDFs to mark up and a good pen feel are daily needs. | Solved: handwritten notes, PDFs, zoom, pens |
| P-04 | Notes pile up and nobody files them. | The owner | Unfiled notes cannot be found again. | Solved: organiser files new notes; inbox with Undo |
| P-05 | It is hard to see how ideas connect. | The owner | Connections are where new ideas come from. | Solved: map, related notes, Noticed, themes |
| P-06 | Capturing must take seconds, on a phone. | The owner, iPhone | A slow capture is a lost capture. | Solved: Capture sheet; inbox |
| P-07 | Finding a note by the exact word fails when the note uses other words, or is handwriting, a picture or a recording. | The owner | Search that only matches typed words misses most of a day's material. | Solved: search by meaning; handwriting, OCR and transcripts are searchable |
| P-08 | Asking Claude about notes usually means giving a service access to everything. | The owner | The owner wants Claude's help without handing over notes or keys. | Solved: Ask Claude is copy and paste; sealed notes excluded |
| P-09 | A bought app can stop, change or vanish. The owner wants something that is theirs and does not need an engineer to run. | The owner | Long-term trust in the tool. | Solved: plain files on GitHub Pages, no server, no build |

### 1.2 Problems the owner raised over time

Dates and release numbers come from `CLAUDE.md` "Requests from the owner". The git history is short (the early history was squashed), so earlier items are listed by the feature they describe.

| ID | Problem (in the owner's terms) | Who it affects | Why it matters | Status |
|---|---|---|---|---|
| R-01 | Long notebook names get cut off on covers. | Owner, Notebooks | A name that is cut off cannot be read on the shelf. | Solved in v16: names break onto two lines (three if needed) |
| R-02 | Zoomed in on a handwritten note, I could not reach the far left or right of the page. | Owner, iPad | Cannot write or read at the page edges when zoomed. | Solved in v16 |
| R-03 | Imported PDFs looked soft when zoomed in. | Owner, iPad | Small print on lecture slides and forms must stay crisp. | Solved in v16: the original PDF is kept and drawn sharp |
| R-04 | I wanted more covers, and my own default text size and colour. | Owner | Making the app feel like theirs. | Solved in v17: 28 more covers (66 in 11 collections); default text in Settings |
| R-05 | Pinch-to-zoom did not follow my fingers and stopped at 3x. | Owner, iPad | Zoom is used all the time while writing. | Solved in v17: follows the fingers, up to 6x |
| R-06 | I deleted something by mistake (or want a safety net). | Owner | Losing a note for good is the worst outcome. | Solved in v19: Recently deleted, 30 days |
| R-07 | Old notes are forgotten. | Owner | Past notes should come back when they are useful. | Solved in v19: "From your notes" on Today |
| R-08 | I need to look at two notes at once (a PDF and my notes on it). | Owner, iPad and computer | Studying and writing from a source is a daily job. | Solved in v20: two notes side by side |
| R-09 | I need all my highlights in one place. | Owner | Highlighting is how the owner reads; collecting them by hand is slow. | Solved in v20: Highlights screen |
| R-10 | The note title and back button looked blurred on the iPad (not on a laptop). | Owner, iPad Home Screen app | A blurry title looks broken. | Solved in v22: an invisible bar on the top edge. Owner confirmed. |
| R-11 | Text boxes in handwritten notes did not land where I drew them. | Owner, iPad | Layout of handwritten pages must be predictable. | Solved in v23 |
| R-12 | Changing a typed note's title worked "sometimes". | Owner | Renaming should always work. | Solved in v23: tapping the title edits it |
| R-13 | Notebook lists were in the order notes were made; I want what I touched last at the top. | Owner | The note being worked on should be easy to reach. | Solved in v23 |
| R-14 | "Emptied Recently deleted on the iPad, still there on the computer." | Owner, two devices | Devices must agree, or deleted things come back. | Solved in v24: a waiting change is sent at once when the app is put away |
| R-15 | Moving a text box meant switching tools. | Owner, iPad | Every tool switch interrupts writing. | Solved in v25 |
| R-16 | Pasting a picture did not work well (Capture opened; nothing replaced). | Owner | Screenshots go into notes all day. | Solved in v25: Ctrl/Cmd+V and "Paste a picture" everywhere |
| R-17 | I cannot see how much work is waiting without opening each screen. | Owner | Due tasks should be visible at a glance. | Solved in v26: numbers in the menu |
| R-18 | Tasks across many regions are hard to scan; region colours too few to tell apart. | Owner | A busy task list needs structure. | Solved in v26: Tasks by region; 25 region colours |
| R-19 | Long typed notes are hard to move around in. | Owner | Long notes (study notes, reports) need a table of contents. | Solved in v26: Contents and Pages |

### 1.3 Problems raised in v27 to v29

| ID | Problem (in the owner's terms) | Who it affects | Why it matters | Status |
|---|---|---|---|---|
| N-01 | **Mark up a document.** I get Word (.docx) and PowerPoint (.pptx) files, PDFs and pictures, and want to open any of them and write on them, not only PDFs. | Owner, iPad | Work and study documents arrive in many formats. Converting each by hand before writing is a chore. | Done v28. See the rules below. |
| N-02 | **Sections from imported documents.** Headings in Word, slide titles and sections in PowerPoint, and PDF bookmarks should appear in Contents by themselves. | Owner | A 60-slide deck is unusable without a way to jump around it. | Done v28 |
| N-03 | **Pages in typed notes.** I want to add a page, choose per note whether it is Scroll down, Next page or Endless, and have text flow onto the next page by itself. | Owner | Typed notes should be able to behave like printed pages when that suits the work. | Done v28 (known limits below) |
| N-04 | **Next page or scroll, per note, for handwritten and PDF notes, and page options that are easy to find.** Today "Showing pages" is one setting for every note on the device and sits inside All pages. | Owner, iPad | Some notes (slides) suit turning pages, others (a long PDF) suit scrolling. The choice should be per note and visible. | Done v27 |
| N-06 | **Paper colour for typed pages.** When a typed note shows as pages (Scroll down), the paper turns white. I want to choose its colour, as in handwritten notes; white by default. | Owner | Matches handwritten notes; easier on the eyes. | Done v29 |
| N-07 | **Face ID or Touch ID unlock doesn't seem to work on iPhone** (iOS 27). | Owner, iPhone | Typing the passphrase every time is slow. | Fix in v29 (a stuck first try no longer blocks the button); to confirm on the owner's iPhone |
| N-11 | **Tapping a paragraph to edit jumps somewhere else** (often an empty area). | Owner | Editing should start where I tapped. | Done v29.3 |
| N-12 | **Indent doesn't work**: select a line, tap indent, it should move right, further with each tap. | Owner | Structure in notes. | Done v29.3 |
| N-13 | **Paper colour doesn't apply in Endless.** | Owner | Same look in every view. | Done v29.3 |
| N-14 | **The cut/copy/AutoFill menu shows at the top of the screen**, not by my text. | Owner, iPad | Hard to use. | Needs a screenshot to reproduce |
| N-15 | **After switching apps the note goes back to page 1.** I want it to stay on page 3. | Owner, iPad | Losing my place when reading. | v29.3 covered a reload only; fixed for app switching in v29.4; to confirm on the iPad |
| N-16 | **I tick a checkbox and it isn't saved**; do I need to tap Edit first? | Owner | Ticking tasks should just work. | Done v29.4 (no Edit needed) |
| N-17 | **Labels have different sizes**; same length and same letter size would look nicer, also after leaving a text box. | Owner | Tidy-looking notes. | Done v29.5 (one width), v29.8 (on pages, letter size); to confirm on the iPad |
| N-18 | **A brush** to give selected words the formatting I choose. | Owner | Formatting many places by hand is slow. | Done v29.5 |
| N-19 | **After typing "/" I have to tap twice** to choose Title or Heading. | Owner, iPad | Every tap should count. | Done v29.5; to confirm on the iPad |
| N-20 | **Default size is 14 but new notes are 18**; and I want sizes and colours for title, heading and body. | Owner | My notes should start the way I set them. | Settings sync between devices fixed v29.5; the text box size display (always 18) fixed v29.6; heading settings done v29.5; to confirm |
| N-21 | **Text size goes up and down by 2**; it should be by 1. | Owner | Finer control. | Done v29.7 |
| N-22 | **The brush is only in typed notes**; it should work everywhere. | Owner | One way to format, wherever I write. | Done v29.7 (Today, text boxes, whiteboards) |
| N-23 | **If I forget my passphrase I lose everything.** | Review | A way back in that only I hold. | Done v30 (recovery code) |
| N-24 | **Sync can stop quietly** when the GitHub token expires, or a device falls behind. | Review | Know before it matters. | Done v30 (warnings) |
| N-25 | **Fixes aren't confirmed on the iPad**: tests ran only in Chrome's engine. | Review | Catch iPad-only problems before me. | Done v30 (Safari-engine tests, iPad check list) |
| N-10 | **On the iPhone I can't tick Touch ID / Face ID in Settings** (I can on the iPad). | Owner, iPhone | Without it, the passphrase is typed every time. | Fix in v29.2 (switch usable unless the browser has no passkeys; clear messages); to confirm on the iPhone |
| N-08 | **Text size 12** should be selectable for the default text. | Owner | Smaller text fits more on a page. | Done v29.1 |
| N-09 | **Changing the default font, size or colour should only apply to new notes**, not existing ones. | Owner | Old notes shouldn't change look without being touched. | Done v29.1 |
| N-26 | **An edit on one device can erase a change made on another** while the note is open for typing (reproduced in the 10 Dec review). | Review | Notes written on the iPhone must survive the iPad having the note open. | Done v30.2 |
| N-27 | **Nothing stops a mass deletion**: notes missing from the GitHub copy were removed from every device, skipping Recently deleted. | Review | A bug, an old app version or someone with the token could empty every device. | Done v30.2 |
| N-28 | **A very large collection could look deleted** when GitHub cuts its file list short. | Review | Safe at any size. | Done v30.2 |
| N-29 | **A sealed note changed on two devices** was overwritten when sealed notes were locked on one. | Review | Sealed notes are the most private ones. | Done v30.2 |
| N-30 | **Updates could mix old and new versions** of the app's files ("Later", and the browser's 10-minute copy). | Review | A fix should work the first time. | Done v30.2 |
| N-31 | **Words typed just before leaving the app** waited until it was opened again to sync. | Review | The other device should have them. | Done v30.2 |
| N-32 | **Each sync read every stored page and picture into memory** (212 MB at 1,240 written pages, every 3 minutes). In two or three years of daily handwriting the iPad would close the app mid-sync. | Review v30.3 | Sync should only touch what changed. | Done v30.3 |
| N-33 | **The backup was one giant piece of text** (283 MB at 1,240 pages), and the Markdown export held every page picture at once: both would fail on an iPad long before the notes stopped fitting. | Review v30.3 | A backup has to work when it's needed most. | Done v30.3 |
| N-34 | **The GitHub copy grew about ten times faster than the notes.** A handwritten page went up whole after every 4-second pause, and GitHub keeps every copy (estimated 2 to 4 GB a year of daily handwriting; GitHub asks for well under 5 GB). | Review v30.3 | The copy should grow with the notes. | Done v30.3 |
| N-35 | **The app never asked the device to protect its storage**, so a browser short of space was allowed to clear it. | Review v30.3 | Notes on the device should stay. | Done v30.3 |
| N-36 | **All notes showed 1, 2, 3 instead of a preview of each note.** | Review v30.4 | The list is how notes are found again. | Done v30.4 |
| N-37 | **A quick eraser swipe could miss lines**: only the spots the eraser landed on were checked, not the path between them. | Review v30.4 | Erasing should be as sure as writing. | Done v30.4 |
| N-38 | **Previews showed raw formatting** ("==", "📅 2026-12-16", "- "). | Review v30.4 | Lists should read like the note. | Done v30.4 |
| N-39 | **The lasso's bar of choices ran off the screen inside a notebook** ("Save as sticker" was cut off). | Review v30.4 | Every choice has to be reachable. | Done v30.4 |
| N-40 | **A link to a note that doesn't exist yet only said so.** | Review v30.4 | Linking ahead is how a second brain grows. | Done v30.4 |
| N-41 | **Highlights written as ==text== (Obsidian, Claude's replies) stayed raw.** | Review v30.4 | Notes from other apps should look right. | Done v30.4 |
| N-42 | **Text cut off**: the page number under a handwritten note's name on the phone, "Saved on this d…" on the iPad. | Review v30.4 | The useful part should show. | Done v30.4 |
| N-43 | **Error messages used technical words**, and running out of space while writing had no clear warning. | Review v30.4 | The owner should always know what happened and what to do. | Done v30.4 |
| N-44 | **Capture could slide off the bottom of the iPad side menu** once the task and region lists grew. | Review v30.4 | Capture is the most used button. | Done v30.4 |
| N-45 | **Search looked like it had failed** ("0 notes, No exact matches") while the right notes were listed under "Close in meaning". | Review v30.4 | Search by meaning is a strength; it should lead. | Done v30.4 |
| N-46 | **New notebooks quietly went into the first region.** | Review v30.4 | The app should file things by itself. | Done v30.4 |
| N-47 | **Settings was one very long page** (about five iPad screens), and "Rebuild the index" meant nothing to the owner. | Review v30.4 | Settings should be quick to find your way in. | Done v30.4 |
| N-48 | **#words stayed plain text**, and the app used "tags" and "labels" for two different things. | Review v30.4 | Labelling should take no extra steps, with one clear name. | Done v30.5 |
| N-49 | **Dates written in a task didn't set its due date** ("Compare DPU growth tomorrow"). | Review v30.4 | People write dates as words. | Done v30.5 |
| N-50 | **Handwritten notes kept names like "Notes, 16 Dec"**, hard to tell apart in lists. | Review v30.4 | Names should come by themselves. | Done v30.5 |
| N-51 | **Two rows of tools while only reading on a phone** took a quarter of the screen. | Review v30.4 | Reading needs the room. | Done v30.5 |
| N-52 | **No templates** for the notes written again and again (meetings, one-on-ones, weekly reviews, lectures). | Review v30.4 | A good start saves time every day. | Done v30.5 |
| N-53 | **No keyboard shortcuts** for search or a new note on the iPad keyboard. | Review v30.4 | Expected by people who type a lot. | Done v30.5 |
| N-54 | **Handwritten to-dos didn't reach Tasks** unless typed in a text box. | Review v30.4 | Writing a to-do by hand should be enough. | Done v30.5 |
| N-55 | **Tables were fixed at 3 columns** and hard to grow; no sums, so totals and differences were worked out by hand. | Owner, Dec 2026 | Budgets and lists live in tables, typed and handwritten. | Done v30.6 |
| N-56 | **Answers in tables couldn't be shown as money or percentages**, with set decimals, and only five functions were known. | Owner, Dec 2026 | The owner expects spreadsheet basics. | Done v30.6 |
| N-57 | **Many icon buttons had no name when pressed and held** (top bars of typed notes and whiteboards, colour dots, the phone's back arrow), and others had long instructions as names. | Owner, Dec 2026 | Icons should explain themselves in a word or two. | Done v30.6 |
| N-58 | **Table columns were always even** and a row couldn't be moved without retyping it; whiteboards had no tables. | Owner, Dec 2026 | Wide descriptions and narrow numbers need different widths; lists get reordered. | Done v30.7 |
| N-05 | **A typed note is pushed to the right inside a notebook on a wide iPad.** | Owner, iPad | The note is cramped and looks broken in the owner's usual layout. | Done v27 |

**Rules for N-01 and N-02** (agreed so far):

- The work happens on the device only. Files are never sent to a conversion service.
- The result looks close to the original but not exact. Fonts, spacing and effects can differ.
- For an exact look, export to PDF first (from Word, PowerPoint or Pages) and open the PDF. PDFs are drawn from the original file, so they are exact.
- A picture opens as a page to write on. Several pictures chosen or dropped together become one note with a page each, titled "Pictures, <date>" (the owner's decision); documents still become a note each.
- Sections found in the file appear in Contents without any work from the owner.
- If part of a Word or PowerPoint file could not be shown (a chart, for example), a short message says so in plain words.

**Known limits** (honest list, not bugs to hide):

- Word and PowerPoint: fonts, charts, SmartArt, EMF/WMF pictures, picture crops and fills are not reproduced. The look is close, not exact.
- Old `.doc` and `.ppt` files cannot be opened (the app says so).
- Typed-note pages flow whole blocks: a paragraph is never split across two pages, and a block taller than a page runs over the gap.
- Typed-note PDF export uses the page width last seen on this device (or a reference width), so a PDF made on a phone has the iPad's pages.
- Update every device before using Add page in typed notes: an older app version shows a note that has a page break as empty (see TN-18).

### 1.4 Out of scope

Reading Notability's own `.note` files (needs a binary parser and real samples); a redesign (slim menu rail, one-row toolbar, cover shelf: the owner said to ignore it); a hosted server of any kind.

### 1.5 Ideas waiting for a decision

From `docs/research/2026-11-06-feature-ideas.md`; items 1 to 4 are built. Not requested yet: your own paper (5), links to a page inside a handwritten note (6), voice capture into the inbox (7), reminders through Apple Calendar plus an app-icon count (8), pin favourites (9), saved searches (10), merge or split notes (11), flashcards (12), one note shown inside another (13), answers from a small local language model (14). Suggested on 19 Dec 2026 (after 30.7, as a demanding everyday user; new features paused at the owner's request): find in this note, a monthly safety check on Today (backup, recovery code), conflict copies with Compare, pinned favourites, due dates into Apple Calendar, charts from a table, your own paper, links to a page. Also: a reminder before the GitHub token expires, rows shown in batches in Inbox and Today, and confirming Touch ID / Face ID and Pencil-across-a-page-break on a real iPad.

---

## 2. Requirements

**How to read the tables.** *Shall* statements say what the app must do. *Status* is "Done vN" (the release that shipped it; "v1" means it predates the tracked history) or "Planned" / "In progress". *Test* names files in `tests/` (see `tests/README.md`). A dash means no automated test; those are manual checks. Where `tests/README.md` lists a range (for example t5g-t5l), the range is given because the list does not say which file covers which line.

### 2.1 Capture and inbox

| ID | Requirement | Status | Test |
|---|---|---|---|
| CA-01 | The app shall let the owner save a thought, screenshots or photos, and/or a link in seconds from a Capture sheet (the + button). | Done v1 | test1 |
| CA-02 | Captures shall land in the Inbox until filed. | Done v1 | test1 |
| CA-03 | From Capture the owner shall be able to scan paper, or start a typed note, a handwritten note or a whiteboard. | Done v1 | t5c |
| CA-04 | Photos and screenshots shall be shrunk before encryption, keeping screenshot text readable. | Done v1 | test1 |
| CA-05 | Pasting a picture (Ctrl/Cmd+V or "Paste a picture") shall go into the open note and never open Capture. | Done v25 | t6i |
| CA-06 | Dragging screenshots onto the map (iPad, computer) shall capture them. | Done v1 | - |
| CA-07 | Text in screenshots shall be read on the device (OCR) so it is searchable. | Done v1 | test1, t5c |
| CA-08 | Scanning shall find page edges, allow corner adjustment and offer colour, greyscale or black and white. | Done v1 | t5c |
| CA-09 | The organiser shall file new notes into regions when sure, with an undo list in the Inbox. | Done v1 | t5m |
| CA-10 | On iPad and computers, Capture shall stay visible at the bottom of the side menu however long the menu is. | Done v30.4 | t6y |

### 2.2 Typed notes

| ID | Requirement | Status | Test |
|---|---|---|---|
| TN-01 | The app shall provide a rich editor with title, headings, lists, checklists, quote, callout, post-it, divider, tables, images, stickers, due dates and note links. | Done v1 | t4a, t5j, t5l |
| TN-02 | Typing `/` or markdown shortcuts (`#`, `-`, `1.`, `[ ]`, `>`, `!`, `---`) shall apply styles. | Done v1 | t5j (the `/` menu only) |
| TN-03 | The toolbar shall be the same two rows as handwritten notes and shall be present while reading, so nothing jumps. | Done v1 | t5k, t5l |
| TN-04 | The app shall offer fonts (seven at first, 15 from v28, see TN-19), sizes, alignment and 30 text colours, shown brightened in dark mode. | Done v1 | t6a |
| TN-05 | Tapping a note's title shall start editing the title, every time. | Done v23 | t6g |
| TN-06 | A default text font, size (12 to 28) and colour (Settings) shall apply to typed notes and Today's note made after it was chosen, their PDF export, and new text boxes and whiteboard text. Notes made before keep the default they were made with (since v29.1; before that existing notes followed it). Notes are not rewritten: earlier defaults are kept with the date they ended. | Done v17, extended v18, changed v29.1 | t6a |
| TN-07 | `[[` shall link to another note; links shall show bold and blue. | Done v1 | t4a, t5n |
| TN-08 | Pictures shall be insertable by paste, drag and Insert menu, going where the cursor is (or the end while reading). | Done v25 | t5j, t6i |
| TN-09 | **Contents** shall list headings with reading time, mark the current one, jump under the sticky toolbar, and offer Back to top and To the end. | Done v26 | t6j |
| TN-10 | **Pages** shall show the note as printed pages and jump to the tapped page. | Done v26 | t6j |
| TN-11 | Contents shall also list sections found in imported Word/PowerPoint files and PDF bookmarks (see DI-05). In handwritten notes this is the Contents button (see DI-08). | Done v28 | t6q |
| TN-12 | The owner shall be able to add a page to a typed note (Add page in the Pages panel, Insert > New page, `/` menu). Adding a page to an Endless note switches it to Scroll down. | Done v28 | t6o |
| TN-13 | Each typed note shall have a page mode: Scroll down, Next page or Endless (the default). It is saved per note, not changed by editing the note, and Today's note stays Endless. | Done v28 | t6o |
| TN-14 | In Next page mode, text shall flow onto the next page by itself, a heading moving with the block after it. Paragraphs are never split across pages. Contents, the Pages view and PDF export use the same pages. | Done v28 | t6o |
| TN-15 | A typed note shall sit in the correct place (not pushed right) inside a notebook on a wide iPad. The Outline panel shows only outside notebooks. | Done v27 | t6k |
| TN-16 | A note shall have connections: links both ways, unlinked mentions, related notes by meaning, sub-notes. | Done v1 | t5n, t5p, t5w |
| TN-17 | Fields from a section's table view shall be folded below the text and shown on tap. | Done v1 | t5l |
| TN-18 | A page break shall be a real block (`pageBreak`) that Backspace at the start of the next line removes. Constraint: an older app version shows a note with a page break as empty and would save it empty, so all devices shall be updated before Add page is used. | Done v28 | t6o |
| TN-21 | Tapping text while reading shall start editing at the tapped spot without moving the text on screen; a tap beside the text shall land on that line. | Done v29.3 | t6r |
| TN-22 | Indent more / less shall move ordinary lines and headings right or left by one step (2 em, up to 8) per tap, the selected lines together; Tab and Shift+Tab shall do the same outside lists and tables; lists keep their levels; PDF export shows the indent. | Done v29.3 | t6r |
| TN-23 | A typed note shall reopen where it was being read on that device (Scroll down and Endless: the same lines on screen; Next page: the same page), also after the app was locked or reloaded, and after switching to another app and back (the place shall not be saved or changed while the app is hidden or the window is changing size). Handwritten notes likewise stay on the page being read. | Done v29.3, v29.4 | t6r |
| TN-24 | Ticking or unticking a checkbox while reading (not editing) shall change the note and save it, without entering editing. | Done v29.4 | t6r |
| TN-25 | A brush (copy formatting) shall pick up the look at the cursor or selection (bold, italic, underline, strikethrough, font, size, colour, highlight; the line style when a whole line or just the cursor was picked up) and give it to the next words selected; a double tap keeps it on until tapped again or Escape. It shall work in typed notes and Today's note, carry from one handwritten text box to another (the whole box, with its own font, colour and size), and on whiteboards (colour, plus text size and bold, shape fill and arrow dashes; sticky colours between stickies). | Done v29.5, everywhere v29.7 | t6s |
| TN-26 | One tap shall choose from the / menu, also when the editor updates as the finger lands (the iPad hides its keyboard). | Done v29.5 | t6s |
| TN-27 | The toolbar's text size shall show the size the text appears at, also in text boxes on handwritten pages (measured against the box's own size); − and + shall step from it. | Done v29.6 | t6s |
| TN-28 | The text size buttons (− and +) shall change the size one step at a time (8 to 72). | Done v29.7 | t6s |
| TN-29 | Tapping a link to a note that doesn't exist shall offer to make it, in the same place as the note the link is in, linked to it (a daily note's go to the inbox). | Done v30.4 | t6y |
| TN-30 | `==text==` in Markdown brought in (files, Claude's replies) shall become a highlight. | Done v30.4 | t6y |
| TN-31 | The save status shall be short ("Saved", "Not saved"), and a failed save shall say so in plain words. | Done v30.4 | t6y |
| TN-32 | Typing `#word` then a space or punctuation shall make it a label (a new label, in a colour no other label uses, if needed); Backspace straight after shall put the words back, and a label so made and left unused shall go. Markdown `#Name` of an existing label shall become that label. The UI shall say "labels" and "keywords" (for a note's extra search words), never "tags". | Done v30.5 | t6z |
| TN-33 | A checklist item whose words give a date ("tomorrow", "by Friday", "next week", "in 3 days", "20 Dec") shall get that due date when the cursor leaves it, with Undo; after Undo it shall not get one by itself again. | Done v30.5 | t6z |
| TN-34 | An empty typed note shall offer templates (Meeting, One-on-one, Weekly review, Lecture, Project, Book or article) that fill in headings and, if empty, the title. | Done v30.5 | t6z |
| TN-35 | On a phone, a typed note being read shall show one row of tools; the second comes with editing. | Done v30.5 | t6z |
| TN-36 | Inserting a table shall let the owner choose its size (up to 8 columns by 8 rows from a grid). While the cursor is in a table, a bar under it shall add a row (above a last row of totals) or a column, open Work it out and the other table options, and the columns shall show their letters; Tab in the last cell adds a row. In typed notes, Today's note and text boxes. | Done v30.6 | t7a |
| TN-37 | A table cell starting with "=" shall show what it works out, like a spreadsheet: column letters (alone = the same row), cells (B2) and runs (B2:B6), + − × ÷ and brackets, SUM, AVERAGE, MIN, MAX, COUNT, ROUND; numbers written as $5, S$1,200.50, €3 or 10%, the answer keeping the money sign; a plain message when it can't be worked out. The sum shows while the cursor is in its cell. A row-by-row sum typed in a cell shall be copied to the empty cells below, with Undo, and new rows get it; Work it out shall fill a column (B − C and the like, or one's own) and add or remove a total row. PDF export, Markdown and search use the answers. | Done v30.6 | t7a |
| TN-38 | A table column shall show its answers as they come, as a number, as money or as a percentage, with 0, 1 or 2 decimals (Work it out); sums shall include SUMIF, COUNTIF, AVERAGEIF (conditions such as "Food", ">100", "<>Paid"), IF with AND, OR, NOT and comparisons, MEDIAN, PRODUCT, COUNTA, ROUNDUP, ROUNDDOWN, MOD, POWER, SQRT and & to join words, with a list of them in Work it out. | Done v30.6 | t7a |
| TN-39 | ⋯ under a table shall sort its rows by the column the cursor is in, either way; the header and a total row stay in place, numbers and answers sort by value, empty rows go last. | Done v30.6 | t7a |
| TN-40 | While the cursor is in a table, a handle on each column line shall make that column wider or narrower by dragging (mouse, finger or Pencil); the width is kept (merged cells too) and used by PDF export; ⋯ Make columns even shall put them back. | Done v30.7 | t7c |
| TN-41 | ↑ and ↓ under a table (and in ⋯) shall move the row the cursor is in; the header stays at the top and a last row of totals at the bottom, with a plain message when a row can't move; sums naming single cells shall follow the row (=B3-C3 becomes =B2-C2); Undo puts it back. | Done v30.7 | t7c |
| TN-20 | The owner shall be able to choose a typed note's paper colour in the Pages panel: White (the default for pages), Ivory or Dark, as in handwritten notes; in Endless (since v29.3) the note then shows as one sheet in that colour (none chosen: as before). Saved with the note without changing when it was last changed; PDF export of notes shown as pages uses the same colour (Dark paper with light writing); Endless notes print on white (by design). In dark mode pages stay dark. | Done v29 | t6o |
| TN-19 | The app shall offer 15 fonts (7 before; Lora, EB Garamond, Merriweather, Playfair Display, Inter, Lexend, Patrick Hand and Kalam added), all bundled. A font shall be loaded only when a note uses it (before PDF export or page pictures); the font menu shows each name in its own font. Nothing is fetched from anywhere else. | Done v28 | t6p |

### 2.3 Handwritten notes and PDFs

| ID | Requirement | Status | Test |
|---|---|---|---|
| HW-01 | The Pencil shall write; fingers shall scroll and pinch; the Pencil shall never be cancelled by a pinch. | Done v1 | t5z |
| HW-02 | The app shall offer pens (fountain, ballpoint, brush, pencil, marker, calligraphy) with colour, thickness, smoothing and pressure, plus favourites, highlighter, eraser, lasso, snapping shapes and text boxes. | Done v1 | t4b, t5i |
| HW-03 | Pages shall be A4, or an endless page that grows as the owner writes. | Done v1 | t5i |
| HW-04 | Paper shall be selectable: dot grid, lined, narrow lined, squared, Cornell, blank; in white, ivory or dark. | Done v1 | t5l |
| HW-05 | The owner shall be able to add, reorder and bookmark pages. | Done v1 | t4b |
| HW-06 | The continuous view (pages one under another) shall be the default; the one-at-a-time view shall be available. | Done v1 | t5r |
| HW-07 | A note shall reopen at the page last viewed. | Done v1 | t5q |
| HW-08 | The page view mode (Scroll down, Next page or Endless) shall be chosen per note and be easy to find on the note's own toolbar, for handwritten and PDF notes. Endless is not offered on PDF or photo pages. Adding a page shall work in both views. | Done v27 | t6l |
| HW-09 | Zoom shall run from 1x to 6x, follow the fingers (pinch) or the pointer (Ctrl/Cmd+wheel), show a label, and fit the page when the label is tapped. | Done v17 | t5z |
| HW-10 | Zoomed in, the owner shall be able to scroll and drag to every edge of the page, in both views. | Done v16 | t5x |
| HW-11 | Handwriting shall be read on the device a few seconds after writing stops, so it is searchable and usable in links and search by meaning. | Done v1 | t5h |
| HW-12 | Lasso + Convert to text shall show the reading for correction, then copy it or replace the ink with typed text. | Done v1 | t5h |
| HW-13 | A text box dragged out shall sit where drawn and wrap inside; a tapped box shall stay on screen when zoomed. | Done v23 | t6g |
| HW-14 | A text box or post-it shall move with the text tool (drag), or by its grip while typing, with undo. | Done v25 | t6i |
| HW-15 | The writing window (Zoom) shall let the owner write large and land small on the page. | Done v1 | t5g |
| HW-16 | Layers (Ink, Highlights, custom) shall be hideable and lockable; export shall include only visible layers. | Done v1 | t5g |
| HW-17 | A PDF shall open as a handwritten note whose pages can be drawn on; its text shall be searchable. | Done v1 | t5o |
| HW-18 | The original PDF (up to 40 MB) shall be kept, drawn sharp at any zoom, and embedded in exports with the writing on top. Bigger PDFs shall be kept as 2400 px page pictures. | Done v16 | t5y |
| HW-19 | Long PDFs (up to 300 pages) shall keep memory flat: only pages near the screen are drawn. | Done v1 | t5q |
| HW-20 | Many PDFs, or a zip of PDFs (Notability, GoodNotes exports), shall come in at once; zip folders become sections. | Done v1 | t5u |
| HW-21 | A laser pointer shall draw a fading line and save nothing. | Done v1 | t5o |
| HW-22 | Highlighted words shall be gathered on a Highlights screen: from the PDF's text, else handwriting, else OCR; a word counts when at least half is covered. | Done v20 | t6d |
| HW-23 | Pictures pasted shall land on the visible part of a handwritten page. | Done v25 | t6i |
| HW-24 | Recordings shall play back with writing that fades in by time, and tapping a word shall jump to that moment. | Done v1 | t5b |
| HW-25 | Inside a handwritten note, **Add a document** (+ menu and Pages sheet) shall take PDF, Word, PowerPoint and pictures, several at once, added in order after the current page, with their sections added to Contents. | Done v28 | t6q |
| HW-26 | A handwritten note made from a document shall show a **Contents** button only when it has sections. Sections point at page ids, so adding, removing or reordering pages keeps Contents right; the section you are in is marked ("You're here"). | Done v28 | t6q |
| HW-27 | The eraser shall erase everything along its path, however fast it moves, in both whole-stroke and precise modes. | Done v30.4 | t6y |
| HW-28 | The lasso's bar of choices shall stay inside the visible page; when short of room it shows icons only, and press and hold names each one. | Done v30.4 | t6y |
| HW-29 | The line under a handwritten note's name shall start with the page ("Page 2 of 5"), then notebook and section. | Done v30.4 | t5q, t5r, t6y |
| HW-30 | A handwritten note still called "Notes, <date>" shall offer its first written line as its name once read; one tap takes it, × keeps the name (remembered on that device). | Done v30.5 | t6z |
| HW-31 | A small square drawn at the start of a line (one stroke, or a snapped rectangle) shall make the line a task in Tasks, with the words read from it and a due date if they give one; a tick inside marks it done; ticking or unticking in Tasks draws or removes the tick. A circle is not a box. | Done v30.5 | t6z |
| HW-32 | A handwritten table selected with Move shall offer Add row and Add column (and Rows and columns, as before). | Done v30.6 | t7a |
| HW-33 | Work it out on a handwritten table shall make a chosen column work out a sum of the others (A − B and the like, or one's own) and/or add a total row; the numbers written in the cells are read on the device a moment after writing stops, and the answers are drawn in the table (and its PDF and pictures) and kept with it, so other devices show them without reading again. Answers can be shown as money, a number or a percentage with chosen decimals. Needs reading handwriting on. | Done v30.6 | t7a |
| HW-34 | A handwritten table selected with Move shall show a handle on each inner column line; dragging it shall widen or narrow that column, the columns after it and their writing moving along, the table kept on the page; Undo puts it back; Rows and columns → Make columns even shall make the columns even, each column's writing moving with it. Sums read each cell by its own width. | Done v30.7 | t7c |

### 2.4 Documents import (Mark up a document)

| ID | Requirement | Status | Test |
|---|---|---|---|
| DI-01 | The owner shall be able to open a Word (.docx) file and write on its pages (laid out as A4 pages; page breaks honoured). | Done v28 | t6m, t6n, t6q |
| DI-02 | The owner shall be able to open a PowerPoint (.pptx) file and write on its slides (wide pages; titles, text, pictures and tables placed as on the slide). | Done v28 | t6m, t6n, t6q |
| DI-03 | The owner shall be able to open a picture (photo, screenshot) as a page to write on. Several pictures chosen or dropped together become one note with a page each ("Pictures, <date>", grouped per folder); documents become a note each (owner's decision). | Done v28 | t6n, t6q |
| DI-04 | All conversion shall run on the device. No file shall be sent to any service. | Done v28 | t6n, t6q |
| DI-05 | Headings (Word), slide titles and sections (PowerPoint) and PDF bookmarks shall appear in Contents without any action. | Done v28 | t6m, t6q |
| DI-06 | The app shall tell the owner that imported Word and PowerPoint files look close to the original, not exact, and that an exact look comes from exporting to PDF first (the hint on the Mark up a document sheet). | Done v28 | t6q |
| DI-07 | Opening a PDF shall keep working as in HW-17 to HW-20. | Done v1 | t5o, t5u, t5y |
| DI-08 | **Add a document** inside a handwritten note shall work as in HW-25; Capture's Mark up a document, the notebook button and dropping files on a notebook or the map shall open the same sheet. Pictures dropped on the map with a document come along; pictures alone still go to Capture. Old .doc and .ppt files get a short message. | Done v28 | t6q |
| DI-09 | After a Word or PowerPoint import, the app shall say in plain words what could not be shown (for example a chart). | Done v28 | t6q |
| DI-10 | A document's title shall follow one rule everywhere: the file name without its extension (`docintake.fileTitle`). | Done v28 | t6q |
| DI-11 | The import shall show progress with Cancel; cancelling shall leave nothing stored behind (no stray files). Word pictures are kept only while drawing. The document's text shall be searchable. | Done v28 | t6n, t6q |

### 2.5 Whiteboards

| ID | Requirement | Status | Test |
|---|---|---|---|
| WB-01 | A board shall hold cards for notes (existing or new), sticky notes, text, shapes, frames that carry their contents, photos, arrows that stay attached, and a pen. | Done v1 | t5e |
| WB-02 | The board shall pan and zoom (finger, trackpad, pinch) with an overview to jump around. | Done v1 | t5e, t5e_touch |
| WB-03 | Notes on a board shall show it among their connections. | Done v1 | t5e |
| WB-04 | A board shall export as PDF or image. | Done v1 | t5e |
| WB-05 | New board text shall start with the default text colour and nearest size. | Done v18 | t6a |
| WB-06 | Pasted pictures shall reach the board even when nothing is focused. | Done v25 | t6i |
| WB-07 | A Table tool shall place a table (a header and two rows, fitting the screen) to type in: Tab to the next cell (a new row after the last), Enter to the one below, typing after Tab replaces the cell. Cells starting with "=" work things out as in typed tables, a same-row sum copied to the empty cells below; a broken sum says why. Selected, it offers Add row, Add column and a menu (header row, move or remove a row, remove a column); the corner widens it. Its words and answers reach search, the board's outline, PDF and pictures. | Done v30.7 | t7c |

### 2.6 Notebooks and covers

| ID | Requirement | Status | Test |
|---|---|---|---|
| NB-01 | A shelf of notebooks, each in a region, with sections, notes and sub-notes. | Done v1 | t4c, t5u |
| NB-02 | Covers shall come from a library of 66 in 11 collections, the owner's photo, or a plain colour. | Done v17 | t5s |
| NB-03 | Long names shall fit on the cover on two lines (three if needed); "…" only when nothing fits. | Done v16 | t5s |
| NB-04 | Notes and sub-notes shall list newest first by last change. | Done v23 | t6g |
| NB-05 | On a wide iPad the open note shall sit beside the notebook, and the side panel shall be hideable for more room (focus). | Done v1, room restored v30.2 | t5n |
| NB-06 | A section shall open as table, cards, timeline or board, with presets and filter, sort and group. | Done v1 | t5d |
| NB-07 | Two notes shall be openable side by side on wide screens (900 px or more), with a draggable divider, shared pens, swap, close and a remembered pair. | Done v20 | t6e |
| NB-08 | Side by side shall work for a note opened inside a notebook. | Done v21 | t6e |
| NB-09 | A new notebook's region shall be picked from its name ("Picked from the name"), using meaning when search by meaning is on; the owner's own pick always wins. | Done v30.4 | t6y |
| NB-10 | The Notebooks hint shall name every kind of file that can be brought in (PDFs, Word, PowerPoint, pictures). | Done v30.4 | t6y |

### 2.7 Today, Tasks, Labels, Highlights

| ID | Requirement | Status | Test |
|---|---|---|---|
| TD-01 | Today shall show the week, what is due (late flagged), a quick "add a task", today's note and the day's captures; other days can be browsed. | Done v1 | smoke4, t5p |
| TD-02 | "From your notes" shall show notes from this day in earlier years and one older note worth another look; sealed notes never show. | Done v19 | t6c |
| TD-03 | "Your map this week" shall summarise new notes, regions, links and assistant actions, and be hideable. | Done v1 | t5p |
| TK-01 | Tasks shall gather checklists from every note, typed or handwritten, grouped by date, note or region; ticking updates the note. | Done v1, region v26 | t4a, t6j |
| TK-02 | The menu shall show "N due" on Today and Tasks, tasks left, a line per region, labels and highlights, kept up to date. | Done v26 | t6j |
| TK-03 | The quick task boxes on Today and Tasks shall read dates in what is typed ("Renew passport next week"); a date picked in Tasks wins. | Done v30.5 | t6z |
| LB-01 | Labels stuck on pages shall be collected on a Labels screen with a preview of the spot; names and colours editable. | Done v1 | t4a, t5j |
| LB-02 | Every label tag shall be the same width and have the same letter size (fitting the longest label name, within limits), wherever it shows: typed notes, text boxes (the same size while editing and after), labels stuck on handwritten pages (also ones placed before, which keep their height and place), the Labels screen. | Done v29.5, v29.8 | t6s |
| HL-01 | A Highlights screen shall list highlights with a picture, the words and a colour filter, with Copy as text and Remove; also per note and per notebook. | Done v20 | t6d |
| RG-01 | Regions shall have 25 colours, chosen from a grid that marks colours other regions use. | Done v26 | t6j |

### 2.8 Map and on-device AI

| ID | Requirement | Status | Test |
|---|---|---|---|
| MP-01 | The map shall show every note as a dot and every connection as a line in a kind-specific colour: links, sub-notes, boards, related by meaning. | Done v1 | t5n |
| MP-02 | The owner shall be able to show or hide kinds, light up a neighbourhood (one or two steps), see why two notes connect, and Link them or mark Not related. | Done v1 | t5n, t5p |
| MP-03 | The map shall offer a time filter, Replay and themes (dashed rings). | Done v1 | t5p |
| MP-04 | The map library shall load only when the map opens; the map shall rest when still. | Done v1 | t5q |
| MP-05 | The map assistant shall draw related lines, point out patterns under Noticed, and optionally auto-link very close notes, listing each in the Inbox with Undo. | Done v1 | t5p |
| MP-06 | The organiser shall classify by exemplar phrases and show a plan the owner can untick before filing; it shall add regions when needed. | Done v1 | t5m |
| AI-01 | Search by meaning (MiniLM) shall run on the device; lists of near notes shall be kept encrypted, sealed notes left out. | Done v1 | t5a, t5w |
| AI-02 | Handwriting reading, transcription (Whisper-tiny) and OCR (Tesseract) shall run on the device in a worker. | Done v1 | t5b, t5c, t5h |
| AI-03 | Model files shall be bundled in the app and cached for offline use. | Done v1 | - |
| AI-04 | "Ask Claude" shall build a prompt to paste into a Claude chat, import the reply, and show every change for review. Sealed notes shall be excluded. | Done v1 | test2, test3 |

### 2.9 Search

| ID | Requirement | Status | Test |
|---|---|---|---|
| SE-01 | All notes shall search titles, typed text, handwriting readings, PDF text, OCR and transcripts. | Done v1 | t5a, t5b, t5h |
| SE-02 | Results shall include notes "close in meaning". | Done v1 | t5w |
| SE-03 | Search shall stay quick at 10,000 notes (about 0.1 s). | Done v1 | perf/scale.py |
| SE-04 | Result previews shall be plain words: no list marks, checkboxes, `==`, table rules or link brackets; due dates as "16 Dec". | Done v30.4 | t6y |
| SE-05 | When nothing has the exact words, the notes close in meaning shall come first, with a count that says so; "nothing found" only when nothing at all is. | Done v30.4 | t6y |

### 2.10 Sync and devices

| ID | Requirement | Status | Test |
|---|---|---|---|
| SY-01 | Notes shall sync to a private GitHub repo, one commit per sync, as ciphertext. | Done v1 | t4c |
| SY-02 | Sync shall run 4 s after a change, at once when the app is put away with a change waiting, on return, and every 3 minutes while visible. | Done v1, put-away v24 | t4c, t6h |
| SY-03 | Uploads shall go in batches within GitHub's limits (70 a minute, 440 an hour); a note's files before the note; rate-limit answers shall retry, not error. | Done v1 | t5v |
| SY-04 | Conflicts: typed notes keep the newer version and a "conflict copy" in the Inbox; ink pages merge strokes; notebooks merge; settings merge setting by setting, each keeping its latest change (v29.5). | Done v1, settings v29.5 | test2, t4c, t6s |
| SY-05 | A second device shall join with the repo, token and passphrase. | Done v1 | test2 |
| SY-06 | Every sync commit shall double as version history; each note and ink page can be compared and restored. | Done v1 | t4c |
| SY-07 | Settings shall offer "Sync now" and show the sync state. | Done v1 | test2 |
| SY-08 | The app shall show an update bar when a new version is ready and a "Check for updates" button. A new version shall download all its files fresh and wait: the open app keeps its own files until Update now (or switches at once while locked), so old and new files never mix. Settings shows the version that is running. | Done v1, waiting v30.2 | t5m, t6w |
| SY-10 | An open note (typed or Today's) shall never save over a version made elsewhere: with nothing typed since its last save the editor shows the other version; with words typed meanwhile, those stay and the other version becomes a conflict copy in the Inbox. | Done v30.2 | t6v |
| SY-11 | A note or notebook missing from the GitHub copy that wasn't in this device's Recently deleted shall be kept in Recently deleted here for 30 days (not uploaded; Put back uploads it again with its files), except empty notes. | Done v30.2 | t6v |
| SY-12 | If more than 20 such notes go at once, nothing shall be removed until the owner chooses "Keep them" (they go back to GitHub) or "Remove here too", asked on Today and in Settings. | Done v30.2 | t6v |
| SY-13 | When GitHub cuts the file list short, sync shall read each folder on its own, and stop with a plain message if even that is cut, never treating missing files as deleted. | Done v30.2 | t6v |
| SY-14 | A sealed note or page changed on two devices shall wait while sealed notes are locked (with a notice to open them), then be kept both ways. | Done v30.2 | t6v |
| SY-15 | The open note, handwritten page or whiteboard shall save as the app is put away, and the change shall be sent at once. | Done v30.2 | t6v |
| SY-16 | A sync shall read only each file's details (a list kept beside the files, updated with them), and read a file's contents only to send or merge it. A device from before v30.3 gets the list once. | Done v30.3 | t6x |
| SY-17 | A handwritten note or whiteboard that is open shall be saved on the device as it changes and sent when it's left, when the app is put away, on Sync now, or every 5 minutes; the status line shall say so. | Done v30.3 | t6x |
| SY-09 | The app shall warn on Today and in Settings when the GitHub token expires within 7 days (its date entered in Settings, or read from GitHub when allowed) and when this device hasn't synced for 3 days, with Sync now. | Done v30 | t6t |

### 2.11 Recently deleted

| ID | Requirement | Status | Test |
|---|---|---|---|
| RD-01 | Deleting a note, board or notebook shall put it in Recently deleted for 30 days, on all devices. | Done v19 | t6b |
| RD-02 | "Put back" shall restore it with pages, images and links; a notebook comes back with notes deleted with it. | Done v19 | t6b |
| RD-03 | "Delete now" and "Empty" shall remove for good, including files; after 30 days items go by themselves (sealed ones when sealed notes are next opened, since only then can they be read). | Done v19, sealed v30 | t6b, t6t |
| RD-04 | Emptying on one device shall reach the other at its next sync, and be sent at once when the app is put away. | Done v24 | t6h |
| RD-05 | Sealed binned notes shall leave the list when sealed notes lock. | Done v19 | - |
| RD-06 | Notes removed on another device without going through Recently deleted shall appear in Recently deleted here (see SY-11). | Done v30.2 | t6v |

### 2.12 Export and backup

| ID | Requirement | Status | Test |
|---|---|---|---|
| EX-01 | A note or notebook shall export as PDF or Markdown; everything as a Markdown zip, written into the zip a file at a time (v30.3). | Done v1, streamed v30.3 | t5y, t6x |
| EX-02 | PDF export shall match the default text and embed original PDF pages with writing on top; turned pages become pictures. | Done v18 | t5y, t6a |
| EX-03 | Endless handwritten pages shall export as A4 pieces. | Done v1 | - |
| EX-04 | An encrypted backup shall be available in Settings. Since v30.3 it is one line per note or file, built a file at a time, and restored a piece at a time; older backups still restore. | Done v1, v2 format v30.3 | t6x |
| EX-06 | The app shall ask the device to protect its storage from automatic clean-up after each unlock, and Settings shall show the space used and whether it's protected. | Done v30.3 | t6x |
| EX-05 | Exports shall always use light paper. | Done v1 | - |

### 2.13 Settings

| ID | Requirement | Status | Test |
|---|---|---|---|
| ST-01 | Appearance: match device, light or dark; dark mode shall darken pages and boards, with an option to keep pages light. | Done v1 | t5l, t6a |
| ST-02 | Auto-lock after a chosen time. | Done v1 | - |
| ST-03 | Touch ID / Face ID unlock per device (see NF-S5). On the unlock screen the app tries straight away; a tap on the button shall always stop that try and start a fresh one (iOS can refuse or hang a try made without a tap). The Settings switch shall be usable unless the browser has no passkeys at all; when the device doesn't confirm support the owner can still try, and a failure says what to check. | Done v1, fixed v29, v29.2 | t5t |
| ST-04 | Change passphrase; sealed notes with their own passphrase. | Done v1 | test2 |
| ST-05 | Regions, labels and stickers shall be editable and synced. | Done v1 | t6j |
| ST-06 | On-device intelligence: turn meaning search, organiser and auto-link on or off; rebuild the index. | Done v1 | t5m, t5w |
| ST-07 | "This device" shall show storage used, the app version and Check for updates; the app shall ask the browser to keep storage. | Done v1 | t5m |
| ST-08 | Default text (font, size, colour), for notes made from then on; Title, Heading and Subheading each with their own size and colour (Usual follows the body size), on screen and in PDF export. | Done v17, headings v29.5 | t6a, t6s |
| ST-09 | The Home Screen icon shall be the owner's pick (C2: a navy brain of coloured dots on white), with a separate maskable version (picture smaller, for round masks). Sources are in `icons/source/`. iOS shows a new icon only after the app is removed from and added back to the Home Screen. | Done v28 | - (checked by eye) |
| ST-10 | Settings shall open with a row of shortcuts to each part; "Refresh search by meaning" replaces "Rebuild the index". | Done v30.4 | t6y |
| ST-11 | Keyboard shortcuts: ⌘K (Ctrl+K) search, ⌘N or ⌘⌥N a new typed note (in the notebook shown), ⌘/ the list of shortcuts. | Done v30.5 | t6z |
| ST-12 | Every icon button shall have a short name (one to three words), shown on hover with a mouse or on press and hold on touch (the press doesn't count as a tap), with its keyboard shortcut where there is one and a second line only for tools whose name doesn't explain them; buttons whose words already say it show nothing. Checked at the top of every screen. | Done v30.6 | t7b |

### 2.14 Non-functional requirements

#### Security and privacy

| ID | Requirement | Test |
|---|---|---|
| NF-S1 | Everything stored or synced shall be AES-256-GCM encrypted (`js/crypto.js`). A random data key is wrapped by the passphrase (PBKDF2-SHA256, 600,000 rounds). The data key is created non-extractable. There is no reset. | test1, test2, t4c |
| NF-S2 | Each record shall be bound to its id (AES-GCM additional data). | - |
| NF-S3 | Sealed notes shall use a second key and passphrase, stay hidden until opened, never be indexed while locked, never be sent anywhere except encrypted to the owner's own sync repo, be excluded from Ask Claude and from Markdown export, and leave nothing readable on the device (no reading places). | test2, t6t |
| NF-S4 | The Content-Security-Policy in `index.html` shall allow only `'self'` plus `https://api.github.com` for connections (scripts: `'self' 'wasm-unsafe-eval'`). Fonts, libraries and AI models are bundled in `vendor/` and `fonts/`. No third-party requests, analytics or CDNs. | - (checked by reading `index.html`) |
| NF-S5 | Touch ID / Face ID unlock shall be optional and per device. A WebAuthn passkey's PRF secret (HKDF, then AES-GCM) wraps a copy of the data key kept only in that device's `meta` store: never synced, never in backups. The passphrase is required every 30 days and always for sealed notes. The device passcode can stand in for biometrics (a WebAuthn limit). | t5t |
| NF-S6 | The GitHub token shall be pasted only into the app and stored encrypted. No one else (including Claude) shall ask for, read or handle it. | - |
| NF-S7 | "Ask Claude" shall need no API key; the owner copies and pastes. | - |
| NF-S8 | The repo shall hold only app code, never notes or personal data. | - |
| NF-S9 | Imported documents (N-01) shall be converted on the device. Nothing is sent anywhere and nothing is fetched while converting. Done v28. | t6n, t6q |
| NF-S10 | A passphrase lock file that arrives from GitHub with a different passphrase shall only be used once a passphrase unlock opens it and it opens this vault's own data; otherwise the device keeps its own (someone holding the GitHub token can't lock the owner out). Lock files with a weaker work factor than the app uses are refused. | Done v29.9 | t6s |
| NF-S11 | A recovery code (128 random bits, shown once to write down or print) shall be able to open the vault with a new passphrase, on the unlock screen and when setting up a device; making a new one replaces the old. It locks a copy of the same key, like a passphrase. | Done v30 | t6t |
| NF-S12 | New passphrases (vault, change, sealed) shall have at least 14 characters or four or more words. | Done v30 | t6t |
| NF-D1 | **Saves of one note shall be applied in the order asked** (`vault.saveNote`, a queue per note id). Background jobs that only add to a note (handwriting reading, page summaries) shall be given the newest copy when their turn comes and never write an old copy over a newer change. Before v28 this could flip a note's page setting back after the owner changed it. Done v28. | t5r, t6h |

#### Performance (baselines at 10,000 notes, headless, no GPU)

| Action | Time |
|---|---|
| Unlock | about 1.2 s |
| All notes | 0.09 s |
| Search | about 0.1 s |
| Map opens | about 4 s, then idle |
| Save with the map open | about 0.06 s |
| Startup JS before unlock | about 870 KB (0.3 s to the lock screen with the processor slowed 4x) |
| 1,240 written pages (300 handwritten notes) | unlock 0.25 s; a 40-page note opens in 0.3 s; scrolling it, worst 0.24 s per screen |
| Sync with 1,240 written pages | reads only changed pages (before v30.3: 212 MB each time) |
| Long PDF flipping | memory stays flat (about 7 decoded pages kept) |

Measured by `tests/perf/` (`scale.py 10000`, `perf.py`, `startup.py`); these are measurements, not pass/fail tests. The meaning index is worked out once and then patched for changed notes only.

#### Offline

- The service worker (`sw.js`) caches the app shell, vendor files and fonts. Every new JS or CSS file shall be added to `SHELL`, or it will not work offline.
- `VERSION` (`sb-vN`) shall be bumped on every release so installed copies update.
- Saving is local first. Sync happens when a connection exists.
- AI model files and the AI library are downloaded once (about 22 MB for meaning, 21 MB for handwriting, 44 MB for transcription) and kept across app updates (fixed in v30: the library was dropped at each update).

#### Devices

- **iPad with Apple Pencil is the first-class target.** Layouts use the wide screen (side panel, side by side, notes beside notebooks).
- **iPhone** is for quick capture and reading. Notes open one at a time.
- **Computer** is supported with keyboard shortcuts, trackpad and wheel zoom.
- Runs as a Home Screen app (PWA). iOS Safari rules apply: WebAuthn needs a fresh tap; fingers scroll and the Pencil writes (`touch-action`); the iPadOS 26 top-edge blur is handled by `.edge-guard`.
- Touch ID / Face ID needs iPadOS or iOS 18 or later (or a browser with passkey PRF support).

#### Accessibility

- Tooltips on hover, and press-and-hold labels on touch devices for toolbar icons.
- Text colours meet at least 5.9:1 contrast in both themes (region colours).
- Light and dark themes; Atkinson Hyperlegible is among the bundled fonts.
- Large tap targets on touch screens. A fuller accessibility review (screen reader labels, reduced motion) has not been done and is not in the sources.

#### UI copy rules

- British / Singapore spelling (colour, organise), sentence case, plain everyday words, short hints.
- Buttons are verbs ("Bring in notes", "Unlock with Touch ID or Face ID").
- No technical terms in the UI (PRF, SHA, IndexedDB). Errors go through `plainError` (v30.4): out of space, offline and stopped get plain lines; anything technical becomes a plain fallback.
- No `alert`, `confirm` or `prompt`; use the shared sheets (`openSheet`, `popover`, `menuSheet`, `confirmSheet`, `passphraseSheet`).
- Explanations to the owner: plain words, outcome first, short.

#### Quality

- Every feature has a Playwright test; all tests pass before pushing. 108 test runs (phone and iPad sizes counted separately), about 40 minutes (`cd tests && ./runall.sh`), plus a set in Safari's engine, as on iPad and iPhone (`./runall.sh --webkit`). A short iPad check list goes with each release.
- Each source file opens with a plain-language comment.

### 2.15 Constraints and assumptions

**Constraints**

- No build step, no npm at runtime, no server. Plain HTML, CSS and JavaScript ES modules.
- No third-party requests. Everything the app needs is bundled.
- The app repo is public. Notes and personal details never go in it.
- GitHub limits: about 80 content requests a minute and 500 an hour; keep the data repo under about 1 GB; one file under 100 MB (so PDFs over 40 MB are kept as page pictures only).
- Safari gives the app up to about 60% of device storage.
- One imported PDF: up to 300 pages.
- Side by side needs a screen at least 900 px wide.
- Touch ID / Face ID depends on passkey PRF support.
- Word and PowerPoint files are laid out on the device with the app's own engine; they look close to the original, not exact. Old `.doc` and `.ppt` are not read.
- Update every device before using Add page in typed notes (older versions show a note with a page break as empty).

**Assumptions**

- The owner has a GitHub account and creates a fine-grained token for the data repo, and renews it when it expires (sync shows a 401).
- The owner installs the app to the Home Screen so Safari does not clear its storage.
- The passphrase is remembered. Without it nothing can be opened.
- The owner reviews changes made by "Ask Claude" before accepting them.
- The owner is not a developer; releases are made with Claude Code.

---

## 3. Architecture

### 3.1 Overview

Second brain is a static web app: HTML, CSS and JavaScript files served from GitHub Pages. After the first load it runs entirely in the browser and works offline. There is no server of ours. The browser's IndexedDB holds encrypted notes. A private GitHub repo holds an encrypted copy so several devices stay in step. AI models run in a web worker on the device.

![Components and data flow](architecture-v28.svg)

```mermaid
flowchart TB
  subgraph Device["On the device (PWA)"]
    UI["Screens: js/views, js/editor<br/>app.js routing, auto-lock"]
    SW["Service worker sw.js<br/>offline cache"]
    V["Vault vault.js<br/>notes in memory, events"]
    C["crypto.js<br/>AES-256-GCM, PBKDF2"]
    DU["deviceunlock.js<br/>Touch ID / Face ID"]
    DB[("IndexedDB second-brain<br/>meta, records, files, local, filemeta")]
    SY["sync.js<br/>Git Data API"]
    AI["ai-worker.js<br/>MiniLM, Whisper, OCR,<br/>handwriting"]
    DOC["Document import<br/>docintake, docread,<br/>docpages, docsections"]
  end
  UI --> V
  V --> C --> DB
  V --- DU
  V --> SY
  UI --> AI
  AI --> V
  UI --> DOC
  DOC --> V
  SW -. caches .- UI
  SY <-->|"HTTPS, ciphertext"| GH[("Private data repo<br/>api.github.com")]
  PAGES["GitHub Pages<br/>app code only"] -->|"app files"| SW
  UI -. "copy / paste" .-> CL["Claude chat (outside)"]
```

### 3.2 Data flows

![Keys, unlock and sync](sync-v27.svg)

**(a) Writing a note, saving, syncing**

1. The owner types or writes. The screen saves after a short pause (ink: debounced 600 ms per page).
2. `vault.js` updates the note in memory and emits an event (`note`, `page`, ...). `vault.rev` goes up, which other code uses as a cache key. Saves of one note run one at a time in the order asked (`saveQueue`, per id). Background jobs that only add to a note (handwriting reading, page summaries) hand in a function that gets the newest note when its turn comes (it may return null to skip), so they never write an old copy over a newer change.
3. The note is encrypted (`crypto.js`, bound to its id) and written to IndexedDB. Ink pages and images are separate encrypted files.
4. `sync.js` runs 4 s later (`scheduleSync`), at once if the app is hidden with a change waiting, on becoming visible, and every 3 minutes while visible. It uploads files before the note, in batches, as one commit.
5. Another device pulls the commit at its next sync, decrypts, merges and saves. Screens update by event.

```mermaid
sequenceDiagram
  participant You
  participant Screen
  participant Vault
  participant IDB as IndexedDB
  participant Sync
  participant Repo as Private data repo
  You->>Screen: type / write with Pencil
  Screen->>Vault: save note (after a short pause)
  Vault->>Vault: update memory, emit event, vault.rev++
  Vault->>IDB: encrypt (AES-256-GCM) and store
  Vault->>Sync: scheduleSync (4 s)
  Sync->>Repo: files first, then note, one commit
  Note over Sync,Repo: other devices pull at their next sync
```

**(b) Unlock**

1. The gate screen (`views/gate.js`) asks for the passphrase.
2. PBKDF2-SHA256 (600,000 rounds) makes a wrapping key that unwraps the data key. The data key is non-extractable and lives only in memory.
3. With Touch ID / Face ID on, a passkey on this device returns a secret (WebAuthn PRF) that unwraps a device-only copy of the data key. This needs a fresh tap on iOS.
4. Notes are read from IndexedDB, decrypted into memory, and background jobs start (meaning index, purge of old deleted items, sync).
5. Sealed notes unlock separately, with their own passphrase and key.

```mermaid
flowchart LR
  P[Passphrase] --> K[PBKDF2 600k rounds] --> W[Unwrap data key]
  T["Touch ID / Face ID<br/>(passkey PRF secret)"] --> D[Unwrap device copy]
  W --> U[Unlocked: notes decrypted in memory]
  D --> U
  U -.-> S["Sealed notes<br/>(own passphrase)"]
```

**(c) On-device AI worker**

1. A screen or background job (`semantic.js`, `organiser.js`, `handwriting.js`, `recorder.js`, `ocr.js`) sends text, audio or an image to `ai-worker.js`.
2. The worker loads the model from `vendor/` (first use caches it) and returns vectors, text or labels. Nothing leaves the device.
3. Results are stored in the note or in `near:lists` (encrypted, sealed notes left out) and shown by the screens.

```mermaid
flowchart LR
  A["Note text / audio / image"] --> M["Main thread<br/>semantic.js, handwriting.js,<br/>recorder.js, ocr.js"]
  M -->|message| W["ai-worker.js"]
  W --> MiniLM["MiniLM: meaning"]
  W --> Wh["Whisper-tiny: speech"]
  W --> T["Tesseract: OCR"]
  W --> HW["Handwriting reader"]
  W -->|"vectors / text"| M
  M --> R["Saved encrypted:<br/>near:lists, note fields"]
```

**(d) Bringing in a document**

1. The owner picks files from Mark up a document (notebook button or Capture), from Add a document inside a handwritten note, or drops them on a notebook or the map.
2. `docintake.js` tells the kind of each file (`fileKind`) and reads it (`readFile`). PDFs go the existing way. Old `.doc` and `.ppt` get a short message.
3. For Word and PowerPoint, `docread.js` parses the file's XML on the device (headings, lists, tables, pictures, page breaks; slides with shapes at fractions of the slide, titles, notes, sections).
4. `docpages.js` (`documentPages`) turns that into page pictures: Word laid out as A4 pages with the typed-note engine, slides drawn at 2000 px, pictures through the photo page path. It also gathers the document's text and its sections (`docsections.js`: Word headings, PowerPoint sections and slide titles, or PDF bookmarks).
5. The page pictures are stored encrypted as page backgrounds (`bg`); the result is a handwritten note with `docSections` (each pointing at a page id) and searchable `pdfText`. Progress shows with Cancel; cancelling deletes what was stored.
6. After a Word or PowerPoint import, `docintake.warningText` says in plain words what could not be shown. All of this runs on the device; nothing is sent anywhere. The note then syncs like any other.

```mermaid
flowchart LR
  F["File: .pdf .docx .pptx<br/>or pictures"] --> I["docintake.js<br/>fileKind, readFile"]
  I -->|"docx / pptx"| R["docread.js<br/>parse the file's XML"]
  I -->|"pdf / pictures"| P
  R --> P["docpages.js<br/>page pictures, text,<br/>sections (docsections.js)"]
  P --> E["Encrypted page backgrounds<br/>(files store)"]
  P --> N["Handwritten note<br/>docSections, pdfText"]
  E --> N
  N --> V["Vault, then sync<br/>like any note"]
  I -.-> W["Warning in plain words"]
```

### 3.3 Data model in brief

- **Note** (`normNote` in `js/model.js`): `kind` is `note` (typed: `doc` / `body`), `ink` (handwritten: `pages[]`) or `board`. Also:
  - placement: `region`, `inbox`, `notebook`, `section`, `parent` (sub-notes);
  - connections and labels: `links`, `suggested`, `dismissed`, `labels`, `tasks`;
  - attachments: `files`, `recordings`, `props`, `pdfText`;
  - display: `layers`, `layout` (`scroll` = endless page), `pageView` (ink only, v27: `continuous` / `single` / null = the device's setting), `pageMode` (typed only, v28: `down` / `next` / null = Endless);
  - documents (v28): `source` (`docx` or `pptx`, for notes made from those files), `docSections` (ink: `[{ title, level, pageId }]`), `hlCount` (ink: number of highlights, worked out in the page summary);
  - flags: `sealed`, `daily`; deletion: `binnedAt`, `binBatch`.
- **Notebook**: `kind: notebook`, `sections[]`, `cover { style, color, photo, titleStyle }`, `paper`, `paperColor`.
- **Handwritten page**: `{ id, paper, color, h, bg?, pdf? }`. The page's ink is a separate encrypted file (gzip JSON of strokes and objects). `bg` is a background image file id. `pdf: { file, n }` points at the kept original PDF (one file per import) and the page number. A page is 1000 units wide. Pages made from Word, PowerPoint or pictures have only `bg` (a rendered picture) and no `pdf`.
- **Typed note document** (`doc`): besides paragraphs, headings, lists, tables and so on, a `pageBreak` atom node forces a new page. Word's page breaks come in as the same node. Pages are layout only: the text stays one document.
- **Device settings** (`state.device`, encrypted, not synced): paper, page view, semantic, organise, autoLink, autoLockMin, sync target and token, organiser log and more.
- **Synced settings** (`state.config`): regions, labels, stickers, default text.
- **Sync repo layout**: `notes/<id>.json`, `files/<id>.bin`, `keyring.json`.
- **IndexedDB stores**: `meta`, `records`, `files`, `local`.

### 3.4 Module map

| Area | Files |
|---|---|
| Entry, routing, auto-lock, background jobs | `js/app.js` |
| Vault, storage, events | `js/vault.js`, `js/db.js` |
| Encryption, device unlock | `js/crypto.js`, `js/deviceunlock.js` |
| Sync | `js/sync.js`; `js/editguard.js` (an open note never saves over another device's change); `js/views/notices.js` (sync warnings with their buttons, on Today and in Settings) |
| Note model, search, tasks, daily notes | `js/model.js`, `js/doc.js`, `js/notework.js`, `js/connections.js` |
| Typed notes | `js/views/note.js`, `js/editor/rich.js`, `js/editor/toolbar.js`, `js/fonts.js` (the 15 fonts; `fontIdsIn` / `loadFonts` load only the fonts a note uses), `js/views/contents.js` |
| Typed-note pages | `js/editor/pages.js` (one `flow()` that places blocks on pages; sheets, Next page `pager`), `js/pagedexport.js` (the same pages for PDF export), the Pages panel in `js/views/note.js` |
| Handwritten notes | `js/views/inknote.js`, `js/editor/ink.js`, `js/editor/inkdraw.js`, `js/editor/pagestack.js`, `js/editor/zoomstrip.js`, `js/handwriting.js` |
| Highlights | `js/highlights.js`, `js/views/highlights.js` |
| Side by side, focus | `js/views/split.js`, `js/focus.js` |
| PDFs and import | `js/pdf.js`, `js/pdfview.js`, `js/bulkimport.js`, `js/views/importsheet.js`, `js/handoff.js` |
| Mark up a document (Word, PowerPoint, pictures, PDF) | `js/docintake.js` (file kinds, reading, one title rule, warnings), `js/docread.js` (parses .docx and .pptx), `js/docpages.js` (pages, text and sections from a document), `js/docsections.js` (sections, PDF bookmarks, matching sections to pages), `js/views/docsheet.js` (the Mark up / Add a document sheet), `js/views/inkcontents.js` (Contents in handwritten notes) |
| Export | `js/export.js`, `js/markdown.js` |
| Whiteboards | `js/views/board.js`, `js/boarddraw.js` |
| Notebooks, covers | `js/views/notebooks.js`, `js/covers.js`, `js/coverart.js`, `js/coverart2.js` (generated by `tools/covergen.py` and `tools/covergen2.py`) |
| Map | `js/views/map.js`, `js/graph.js`, `js/mapdata.js`, `js/mapassist.js`, `js/minimap.js` |
| On-device AI | `js/ai.js`, `js/ai-worker.js`, `js/semantic.js`, `js/organiser.js`, `js/ocr.js`, `js/recorder.js`, `js/scan.js` |
| Ask Claude | `js/claude.js`, `js/views/ask.js`, `js/views/review.js` |
| Screens | `today.js`, `inbox.js`, `notes.js`, `tasks.js`, `labels.js`, `tableview.js`, `history.js`, `scanner.js`, `settings.js`, `gate.js`, `shell.js`, `deleted.js`, `capture.js`, `organise.js`, `recordings.js` (all in `js/views/`) |
| Today extras | `js/resurface.js`, `js/counts.js` |
| Pictures, clipboard | `js/images.js`, `js/clipimages.js` |
| UI helpers, theme, icons | `js/ui.js`, `js/util.js`, `js/theme.js`, `js/icons.js`, `js/stickers.js`; Home Screen icon sources in `icons/source/` |
| Updates, offline | `sw.js`, `js/appupdate.js` |
| Shell and security policy | `index.html`, `css/app.css`, `css/notes.css`, `manifest.webmanifest` |
| Libraries and models | `vendor/`, `fonts/` |
| Tests, tools | `tests/`, `tools/` |

Routes (hash-based, in `js/app.js`): `#/today`, `#/map`, `#/inbox`, `#/notes`, `#/note/:id`, `#/notebooks`, `#/notebook/:id`, `#/tasks`, `#/labels`, `#/ask`, `#/review`, `#/settings`, `#/deleted`, `#/highlights`, and `#/note/:id?beside=:id2`. Each view exports `mount(main, params, ctx)` returning `{ update, onEvent, destroy }`.

Events (`vault.emit`): `note`, `delete`, `remote`, `sealed`, `config`, `sync`, `unlock`, `device`, `notebook`, `page`, `ocr`.

### 3.5 Key design decisions

| Decision | Why | Consequence |
|---|---|---|
| **No build step, no npm at runtime** | The owner is not a developer; edit-and-push must be enough. | Libraries are vendored in `vendor/`. Plain ES modules. |
| **No server of ours** | Nothing to run, pay for or breach. | Everything runs in the browser; GitHub Pages only serves files. |
| **Everything encrypted on the device** | "What I upload should only be available to myself." | No reset; passphrase loss is final. The data key is non-extractable. |
| **GitHub as storage and sync** | The owner already has an account; commits give version history for free. | Rate limits shape the sync (batches, budgets). Token must be renewed. |
| **AI on the device, in a worker** | Notes never leave the device. | Models are bundled and downloaded once; heavy work is time-sliced. |
| **"Ask Claude" is copy and paste** | Claude helps without access or a key. | The owner pastes and reviews each change. Sealed notes never included. |
| **Static CSP with only `'self'` and `api.github.com`** | Blocks accidental or hostile third-party requests. | No CDNs or analytics, ever. |
| **Binned notes stay in the record set with `binnedAt`** | So deletion syncs and can be undone. | `place()` hides them from every other screen. Older app versions would show them, so devices must update. |
| **Ink pages as separate encrypted files** | A stroke should not rewrite the whole note. | Files go up before the note; pages merge stroke by stroke. |
| **Only visible parts of a page get pixels; PDFs drawn from the original** | Keeps long PDFs fast and sharp. | Careful layout rules (see `CLAUDE.md` "Things that are easy to break"). |
| **Documents are turned into pages to write on, on the device** | The owner wants to write on Word, PowerPoint and pictures as on a PDF, and no file may leave the device. | The look is close, not exact (fonts, charts and SmartArt are not reproduced). For an exact look, export to PDF first. |
| **Typed-note pages are layout only** | One editor and one document keeps typing, undo, search and sync simple. | Whole blocks flow to the next page (a paragraph is never split). Older app versions cannot read a page break, so devices must update. |
| **Saves of one note go through a queue, and background jobs get the newest note** | A slow background job once saved an old copy over a newer change and flipped a setting back. | Never wait for a save of the same note from inside a save of it. |
| **Sync never removes or overwrites what it can't account for** (v30.2) | A whole-app review found ways a note could vanish: an open editor saving over another device's change, removals that skipped Recently deleted, a cut-short file list, a locked sealed note. | When in doubt sync keeps both, keeps a copy in Recently deleted, waits, or asks; conflict copies and kept items may need tidying by hand. |
| **The note being written syncs when you leave it** (v30.3) | A page went up whole after every pause, filling the GitHub copy about ten times faster than the notes grew. | Another device sees writing a few minutes later (on leaving the note, putting the app away, Sync now, or every 5 minutes). |
| **A new version waits until the app switches** (v30.2) | Taking over at once mixed old and new files in an open app. | The update bar's Update now (or locking) is what switches; if the browser leaves the new version waiting, the page loads again after 8 s (at most twice, never over a typed passphrase). Devices on 30.1 or older take 30.2 over the old way, once. |
| **Mockup first for big features; every feature gets a test** | The owner likes to see it before it is built. | Releases take time, but regressions are rare. |

---

## 4. Glossary

| Term | Meaning |
|---|---|
| **Region** | A top-level area of life or work (for example Health, Work). Notes are filed into regions; the map clusters notes by region. Synced; 25 colours. |
| **Notebook** | A shelf item with a cover that holds sections, notes and sub-notes. Lives in a region. |
| **Section** | A group of notes inside a notebook. Can be shown as table, cards, timeline or board. |
| **Sub-note** | A note placed under another note. |
| **Typed note** | A note written with the keyboard (`kind: note`). |
| **Handwritten note** | A note of pages to write on with the Pencil (`kind: ink`). Also how a PDF opens. |
| **Whiteboard** | An open canvas of cards, sticky notes, shapes and arrows (`kind: board`). |
| **Page** | One sheet of a handwritten note: paper, optional background (photo or PDF page) and ink. |
| **Endless page** | A handwritten note's layout as one long page that grows (`layout: scroll`). |
| **Continuous view / One at a time** | Two ways to move through pages: scroll them one under another, or turn them. |
| **Layer** | A level of a handwritten page: Ink, Highlights, or your own. Can be hidden or locked. |
| **Highlight** | A highlighter stroke (or typed highlight mark) gathered with its words on the Highlights screen. |
| **Label** | A tag stuck anywhere on a page (for example Important) to find the spot later. |
| **Sticker / post-it** | Decoration. Post-its fold to a small square. Not for finding things (use labels). |
| **Inbox** | Where captures wait to be filed. |
| **Capture** | The quick-save sheet (the + button). |
| **Today** | Home screen: the week, what is due, today's note, the day's captures. |
| **Daily note** | The note for one day, typed into straight from Today. |
| **Organiser** | On-device filing of notes into regions, with a plan to review and Undo. |
| **Map assistant** | On-device helper that draws related lines, points out patterns (Noticed) and can auto-link. |
| **Connections** | Links both ways, unlinked mentions, related notes and sub-notes for a note. |
| **Related (by meaning)** | Notes the device judges to say similar things; amber dashed lines on the map. |
| **Theme** | A dashed ring on the map around notes in a region that belong together. |
| **Sealed note** | A note behind a second passphrase, hidden until opened, never shared. |
| **Passphrase** | The words that unlock the data key. Cannot be reset. |
| **Data key** | The random key that encrypts everything. Wrapped by the passphrase. |
| **Vault** | The unlocked, in-memory copy of the notes (`vault.js`). |
| **Recently deleted** | The 30-day bin for notes, boards and notebooks. |
| **Conflict copy** | The older version kept in the Inbox when two devices edited the same typed note. |
| **Data repo** | The private GitHub repo (`second-brain-data`) holding ciphertext. |
| **Ask Claude** | Copy-and-paste prompts for a Claude chat; the reply is imported and reviewed. |
| **Contents / Pages** | Navigation: headings with reading times and a printed-page view in typed notes; sections of an imported document in handwritten notes. |
| **Focus** | Hiding the side panel and notebook list for more room to write. |
| **Beside / side by side** | Two notes open next to each other on wide screens. |
| **Service worker** | The browser helper that stores the app for offline use and fetches updates. |
| **PWA** | A web app installed to the Home Screen. |
| **Mark up a document** | Opening a file to write on it: PDF, Word, PowerPoint or pictures. Worked out on the device; Word and PowerPoint look close to the original, not exact. |
| **Add a document** | Inside a handwritten note, bringing in more pages from a document (PDF, Word, PowerPoint or pictures) after the current page. |
| **docSections / Contents (handwritten)** | The sections found in an imported document (Word headings, PowerPoint sections and slide titles, PDF bookmarks), kept as title, level and page id, shown by the Contents button in a handwritten note. |
| **Page break** | A block in a typed note that forces the text after it onto a new page (Insert > New page; Word's page breaks come in as the same thing). |
| **Scroll down / Next page / Endless** | The three ways pages show, chosen per note. Handwritten notes: Scroll down (pages one under another), Next page (turn pages), Endless (one long page; not for PDF or photo pages). Typed notes: Scroll down (sheets one under another), Next page (one sheet at a time) or Endless (one long page, the default). |

---

## 5. How to update this document

1. Copy this file to `docs/spec/Second Brain - Spec vN.md`, where N is the new service-worker version (for example `v29`). Leave older versions alone: they are the record.
2. Add a row to the Version history table (version, date, what changed). Change the version and date at the top.
3. Update statuses: move "Planned" and "In progress" items to "Done vN" when they ship, and add new problems and requirements. Add a new test name to each requirement. Keep requirement IDs stable; never reuse one.
4. Keep the architecture section true. If the components or flows change, copy the SVGs to `architecture-vN.svg` and `sync-vN.svg` (v28 changed only `architecture-v28.svg`; `sync-v27.svg` is still used), edit them, and point the image links at the new files. Update the Mermaid blocks too.
5. Check the facts against the code: `sw.js` `VERSION`, `tests/README.md`, the baselines in `CLAUDE.md`, the CSP in `index.html`.
6. Regenerate the PDF: `python3 docs/spec/build_pdf.py "docs/spec/Second Brain - Spec vN.md"`.
7. Commit only `docs/spec/`. Never put notes, tokens, email addresses or personal details in this file: the repo is public.
