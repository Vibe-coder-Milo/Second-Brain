// Typing in a note while the same note changes somewhere else (another device's
// sync, or another screen on this device). The editor remembers which version
// of the note it matches. When the stored note moves on:
// - nothing typed since: the editor simply shows the new version;
// - typed since: your words stay the note, and the other version is kept as a
//   "conflict copy" in the inbox (sync does the same for notes changed on two
//   devices). Before 10 Dec 2026 the editor saved over the other version.
// Used by the typed-note screen (views/note.js) and Today's note (views/today.js).

// What identifies a version of a note's words.
export const docSig = (n) => (!n ? 'none' : n.doc ? JSON.stringify(n.doc) : `md:${n.body || ''}`);

export function editGuard() {
  let base = null; // the stored note's words the editor matches
  let shown = null; // the editor's words at that moment
  return {
    // The editor now matches note `n` (just loaded, saved or brought in).
    mark(n, editorDoc) { base = docSig(n); shown = JSON.stringify(editorDoc); },
    // The stored note has changed since mark().
    theirs(n) { return base !== null && docSig(n) !== base; },
    // The editor has words that aren't in any saved version yet.
    mine(editorDoc) { return shown !== null && JSON.stringify(editorDoc) !== shown; },
  };
}

// Show `doc` in the editor without counting it as typing, keeping the cursor
// near where it was.
export function showDoc(editor, doc) {
  if (JSON.stringify(editor.getJSON()) === JSON.stringify(doc)) return;
  const { from, to } = editor.state.selection;
  const focused = editor.isFocused;
  editor.commands.setContent(doc, false);
  if (!focused) return;
  const max = editor.state.doc.content.size;
  try { editor.commands.setTextSelection({ from: Math.min(from, max), to: Math.min(to, max) }); } catch { /* the place is gone */ }
}
