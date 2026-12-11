// The vault: unlock state, decrypted notes held in memory, and all writes.

import * as C from './crypto.js';
import { meta, records, files, wipeAll } from './db.js';
import { uid, bytesToB64, b64ToBytes, utf8, fromUtf8 } from './util.js';
import { normNote, normNotebook, normConfig, defaultConfig, deviceLabel, displayTitle } from './model.js';

export const CONFIG_ID = '__config';

export const state = {
  status: 'loading', // loading | new | locked | unlocked
  deviceId: null,
  keyring: null,
  keys: { m: null, s: null },
  notes: new Map(),
  notebooks: new Map(),
  // Recently deleted: notes and notebooks kept for 30 days (id -> note or notebook).
  bin: new Map(),
  config: null,
  device: null,
  hiddenSealed: 0,
  sync: { state: 'off', message: '', lastSyncAt: null },
};

const listeners = new Set();
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
// Goes up on every change, so screens can tell when cached results are stale.
export let rev = 0;
export function emit(evt) {
  rev++;
  for (const fn of listeners) {
    try { fn(evt); } catch (e) { console.error(e); }
  }
}

let localChangeHook = () => {};
export function onLocalChange(fn) { localChangeHook = fn; }
const changed = () => localChangeHook();

const defaultDevice = () => ({ sync: null, autoLockMin: 10 });

export async function init() {
  state.deviceId = await meta.get('deviceId');
  if (!state.deviceId) {
    state.deviceId = crypto.randomUUID();
    await meta.set('deviceId', state.deviceId);
  }
  state.keyring = (await meta.get('keyring')) || null;
  state.status = state.keyring ? 'locked' : 'new';
}

async function saveDevice() {
  const env = await C.encryptJSON(state.keys.m, 'm', 'device', state.device);
  await meta.set('device', env);
}
export async function updateDevice(patch) {
  state.device = { ...state.device, ...patch };
  await saveDevice();
  emit({ type: 'device' });
}

export async function saveConfig(patch = {}) {
  const now = Date.now();
  // Each changed setting gets a time, so sync can merge two devices' changes (mergeConfig).
  const stamps = { ...(state.config?.stamps || {}) };
  for (const k of Object.keys(patch)) stamps[k] = now;
  state.config = normConfig({ ...state.config, ...patch, stamps, updatedAt: now });
  await writeRecord(CONFIG_ID, state.config, 'm');
  emit({ type: 'config' });
  changed();
}
// Sync: keep the settings merged from this device's and another device's changes.
export async function replaceConfig(cfg) {
  state.config = normConfig(cfg);
  await writeRecord(CONFIG_ID, state.config, 'm');
  emit({ type: 'config' });
}

async function writeRecord(id, obj, kid) {
  const key = state.keys[kid];
  if (!key) throw new Error('Unlock sealed notes first.');
  const env = await C.encryptJSON(key, kid, id, obj);
  const prev = await records.get(id);
  await records.put({ id, env, rev: (prev?.rev || 0) + 1, dirty: true, deleted: false, remoteSha: prev?.remoteSha || null });
}

// Records hold either a note or a notebook; put each in the right map
// (or in Recently deleted, out of everything else's sight).
function place(id, obj) {
  if (obj?.binnedAt) {
    state.bin.set(id, obj.kind === 'notebook' ? normNotebook(obj) : normNote(obj));
    state.notes.delete(id);
    state.notebooks.delete(id);
    return;
  }
  state.bin.delete(id);
  if (obj?.kind === 'notebook') {
    state.notebooks.set(id, normNotebook(obj));
    state.notes.delete(id);
  } else {
    state.notes.set(id, normNote(obj));
    state.notebooks.delete(id);
  }
}

export async function createVault(passphrase) {
  const { wrapped, key } = await C.newWrappedKey(passphrase);
  const keyring = { format: 'second-brain-keyring', v: 1, vaultId: crypto.randomUUID(), main: wrapped, sealed: null, updatedAt: Date.now() };
  await meta.set('keyring', keyring);
  await meta.set('keyringDirty', true);
  state.keyring = keyring;
  state.keys.m = key;
  state.notes = new Map();
  state.notebooks = new Map();
  state.device = defaultDevice();
  await saveDevice();
  state.config = defaultConfig();
  await saveConfig();
  state.status = 'unlocked';
  requestPersistence();
  emit({ type: 'unlock' });
}

// Used when joining an existing vault from another device or a backup.
export async function adoptKeyring(keyring, passphrase, { keyringSha = null } = {}) {
  const key = await C.unwrapKey(keyring.main, passphrase);
  await meta.set('keyring', keyring);
  await meta.set('keyringDirty', false);
  if (keyringSha) await meta.set('keyringSha', keyringSha);
  state.keyring = keyring;
  state.keys.m = key;
  state.device = defaultDevice();
  await saveDevice();
  await loadAll();
  state.status = 'unlocked';
  requestPersistence();
  emit({ type: 'unlock' });
}

function requestPersistence() {
  try { navigator.storage?.persist?.(); } catch { /* not supported */ }
}

export async function unlock(passphrase) {
  state.keys.m = await keyFromPassphrase(passphrase);
  await opened();
}

// A passphrase lock file that came from GitHub with a different passphrase
// (changed on another device) waits here until it is proven: it must unlock
// with the passphrase typed AND open this vault's own settings. Before
// 26 Nov 2026 it replaced this device's at once, so someone holding the
// GitHub token could swap in a fake one and lock every device out.
async function keyFromPassphrase(passphrase) {
  const pending = await meta.get('keyringPending');
  if (pending?.main && pending.vaultId === state.keyring.vaultId) {
    let key = null;
    try { key = await C.unwrapKey(pending.main, passphrase); } catch { /* not the new passphrase: try this device's */ }
    if (key) {
      if (await opensVault(key)) {
        state.keyring = { ...state.keyring, ...pending };
        await meta.set('keyring', state.keyring);
        await meta.del('keyringPending');
        return key;
      }
      await meta.del('keyringPending'); // it opens, but not this vault: a fake, drop it
    }
  }
  return C.unwrapKey(state.keyring.main, passphrase);
}
// Does this key open this vault's settings? (A brand-new vault has none yet.)
async function opensVault(key) {
  const cfg = await records.get(CONFIG_ID);
  if (!cfg?.env || cfg.deleted) return true;
  try { await C.decryptJSON(key, CONFIG_ID, cfg.env); return true; } catch { return false; }
}
// Sync: another device's lock file. A new main passphrase waits (see
// keyFromPassphrase); sealed notes set up elsewhere are taken at once, and the
// sealed lock this device had is kept in case the new one doesn't open.
export async function remoteKeyring(rk) {
  const cur = state.keyring;
  const sameMain = JSON.stringify(rk.main) === JSON.stringify(cur.main);
  if (!sameMain) await meta.set('keyringPending', { vaultId: rk.vaultId, main: rk.main, updatedAt: rk.updatedAt });
  // A recovery code made (or replaced) on another device.
  if (rk.recovery && JSON.stringify(rk.recovery) !== JSON.stringify(state.keyring.recovery || null)) {
    state.keyring = { ...state.keyring, recovery: rk.recovery, recoveryAt: rk.recoveryAt || null };
    await meta.set('keyring', state.keyring);
  }
  if (JSON.stringify(rk.sealed || null) !== JSON.stringify(cur.sealed || null) && rk.sealed) {
    if (cur.sealed) await meta.set('sealedPrev', cur.sealed);
    state.keyring = { ...state.keyring, sealed: rk.sealed };
    await meta.set('keyring', state.keyring);
  }
  emit({ type: 'sealed' });
}

// Unlock with a data key from elsewhere (Touch ID / Face ID). It must open
// this vault's settings before it's used.
export async function unlockWithKey(key) {
  if (!(await opensVault(key))) throw new Error('That didn’t match. Use your passphrase.');
  state.keys.m = key;
  await opened();
}

async function opened() {
  requestPersistence(); // ask again each time: keeps the browser from clearing it to free space
  await loadAll();
  state.status = 'unlocked';
  emit({ type: 'unlock' });
  migrateDefaults().catch((e) => console.warn('migrate', e));
}

// One-off changes to defaults. Lined paper was the default for new pages;
// dot grid is now. Notebooks still on the old default switch (pages already
// written keep their paper).
async function migrateDefaults() {
  if (state.config?.paperV2) return;
  for (const nb of [...state.notebooks.values()]) {
    if (nb.paper === 'ruled' && (!nb.sealed || state.keys.s)) await saveNotebook({ ...nb, paper: 'dotted' }, { touch: false });
  }
  if (state.device?.paper === 'ruled') await updateDevice({ paper: 'dotted' });
  await saveConfig({ paperV2: true });
}

export async function loadAll() {
  const recs = await records.all();
  state.notes = new Map();
  state.notebooks = new Map();
  state.bin = new Map();
  let hidden = 0;
  let config = null;
  for (const r of recs) {
    if (r.deleted || !r.env) continue;
    if (r.id === CONFIG_ID) {
      try { config = normConfig(await C.decryptJSON(state.keys.m, r.id, r.env)); } catch (e) { console.warn('config unreadable', e); }
      continue;
    }
    const key = state.keys[r.env.k];
    if (!key) { hidden++; continue; }
    try {
      place(r.id, await C.decryptJSON(key, r.id, r.env));
    } catch (e) {
      console.warn('Could not decrypt', r.id, e);
    }
  }
  state.hiddenSealed = hidden;
  state.config = config || state.config || defaultConfig();
  const dev = await meta.get('device');
  if (dev) {
    try { state.device = { ...defaultDevice(), ...(await C.decryptJSON(state.keys.m, 'device', dev)) }; } catch { state.device = defaultDevice(); }
  } else if (!state.device) state.device = defaultDevice();
}

// Apply one record that arrived from sync (already stored locally).
export async function applyRemoteRecord(rec) {
  if (rec.id === CONFIG_ID) {
    try { state.config = normConfig(await C.decryptJSON(state.keys.m, rec.id, rec.env)); emit({ type: 'config' }); } catch { /* ignore */ }
    return;
  }
  const key = state.keys[rec.env.k];
  if (!key) {
    state.notes.delete(rec.id);
    state.notebooks.delete(rec.id);
    state.bin.delete(rec.id);
    state.hiddenSealed++;
    return;
  }
  try {
    place(rec.id, await C.decryptJSON(key, rec.id, rec.env));
    pageCacheDropStale();
  } catch (e) { console.warn('Could not decrypt synced note', rec.id, e); }
}
export function forgetNote(id) {
  state.notes.delete(id);
  state.notebooks.delete(id);
  state.bin.delete(id);
}
export async function decryptEnv(id, env) {
  const key = state.keys[env.k];
  if (!key) return null;
  const obj = await C.decryptJSON(key, id, env);
  return obj?.kind === 'notebook' ? normNotebook(obj) : normNote(obj);
}

export function lock() {
  state.keys.m = null;
  state.keys.s = null;
  state.notes = new Map();
  state.notebooks = new Map();
  pageCache.clear();
  location.reload();
}

// ---- Recovery code (see crypto.js) -------------------------------------------
export const hasRecovery = () => !!state.keyring?.recovery;
// Make a recovery code (a new one replaces the old). Needs the passphrase.
export async function makeRecoveryCode(passphrase) {
  const code = C.newRecoveryCode();
  let recovery;
  try { recovery = await C.rewrapKey(state.keyring.main, passphrase, C.normRecoveryCode(code)); } catch (e) {
    // A passphrase changed on another device may still be waiting (keyFromPassphrase).
    const pending = await meta.get('keyringPending');
    if (!pending?.main) throw e;
    recovery = await C.rewrapKey(pending.main, passphrase, C.normRecoveryCode(code));
  }
  state.keyring = { ...state.keyring, recovery, recoveryAt: Date.now(), updatedAt: Date.now() };
  await meta.set('keyring', state.keyring);
  await meta.set('keyringDirty', true);
  changed();
  return code;
}
// Forgot the passphrase: the recovery code sets a new one and unlocks. The
// key must open this vault's own settings, as with any new lock file.
export async function recoverWithCode(code, newPass) {
  if (!state.keyring?.recovery) throw new Error('There’s no recovery code for this vault.');
  let main;
  try { main = await C.rewrapKey(state.keyring.recovery, C.normRecoveryCode(code), newPass); } catch (e) {
    if (e.code === 'WRONG_PASSPHRASE') { const x = new Error('That recovery code doesn’t match.'); x.code = 'WRONG_CODE'; throw x; }
    throw e;
  }
  const key = await C.unwrapKey(main, newPass);
  if (!(await opensVault(key))) throw new Error('That recovery code doesn’t open these notes.');
  state.keyring = { ...state.keyring, main, updatedAt: Date.now() };
  await meta.set('keyring', state.keyring);
  await meta.set('keyringDirty', true); // the new passphrase goes to your other devices
  await meta.del('keyringPending');
  state.keys.m = key;
  await opened();
  changed();
}
// Setting up a device with the recovery code instead of the passphrase.
export async function adoptKeyringWithCode(keyring, code, newPass, opts = {}) {
  if (!keyring?.recovery) throw new Error('This vault has no recovery code. Use your passphrase.');
  let main;
  try { main = await C.rewrapKey(keyring.recovery, C.normRecoveryCode(code), newPass); } catch (e) {
    if (e.code === 'WRONG_PASSPHRASE') { const x = new Error('That recovery code doesn’t match.'); x.code = 'WRONG_CODE'; throw x; }
    throw e;
  }
  await adoptKeyring({ ...keyring, main, updatedAt: Date.now() }, newPass, opts);
  await meta.set('keyringDirty', true);
}

export async function changePassphrase(oldPass, newPass) {
  const main = await C.rewrapKey(state.keyring.main, oldPass, newPass);
  state.keyring = { ...state.keyring, main, updatedAt: Date.now() };
  await meta.set('keyring', state.keyring);
  await meta.set('keyringDirty', true);
  changed();
}

// ---- Notes -----------------------------------------------------------------

// Saves of one note go through one at a time, in the order they were asked.
// Otherwise a slow save that started earlier (for example the page summary)
// could finish after a newer one and bring back the older settings. A save
// that only adds to the note can pass a function and `id`: it is handed the
// newest version when its turn comes, so it never writes over a newer change.
const saveQueue = new Map();
export async function saveNote(note, { touch = true, id = null } = {}) {
  const qid = id || note.id;
  const run = (saveQueue.get(qid) || Promise.resolve()).catch(() => {}).then(async () => {
    const next = typeof note === 'function' ? note(state.notes.get(qid)) : note;
    if (!next) return null;
    const n = normNote(next);
    if (touch) { n.updatedAt = Date.now(); n.editedOn = deviceLabel(); }
    await writeRecord(n.id, n, n.sealed ? 's' : 'm');
    state.notes.set(n.id, n);
    emit({ type: 'note', id: n.id });
    changed();
    return n;
  });
  saveQueue.set(qid, run);
  try { return await run; } finally { if (saveQueue.get(qid) === run) saveQueue.delete(qid); }
}

// Two versions of one note and only one can be the note: the other is kept as
// a "conflict copy" in the inbox (from sync, or from an editor that was typing
// while the note changed elsewhere). Returns the saved copy.
export function saveConflictCopy(loser) {
  return saveNote({
    ...normNote({ ...loser }),
    id: uid('n'),
    title: `${displayTitle(loser)} (conflict copy)`,
    titleAuto: false,
    inbox: true,
    region: null,
    suggestedRegion: loser.region,
    daily: null,
    source: 'conflict',
    files: [],
    recordings: [],
    links: [],
    suggested: [],
  });
}

export async function saveNotes(list) {
  const out = [];
  for (const n of list) out.push(await saveNote(n));
  return out;
}

// Deleting for good (from Recently deleted, after 30 days, or an empty note
// nobody wrote in). To delete as people mean it, use binNote.
export async function deleteNote(id) {
  const n = state.notes.get(id) || (state.bin.get(id)?.kind !== 'notebook' ? state.bin.get(id) : null);
  if (!n) return;
  for (const f of n.files || []) await deleteFile(f.id);
  for (const r of n.recordings || []) await deleteFile(r.fileId);
  const pdfs = new Set((n.pages || []).map((p) => p.pdf?.file).filter(Boolean));
  for (const fid of await pageFileIds(n)) if (!pdfs.has(fid) || !pdfInUse(fid, { note: n.id })) await deleteFile(fid);
  for (const p of n.pages || []) pageCache.delete(p.id);
  // Sub-notes move up a level rather than vanishing with their parent.
  for (const child of [...state.notes.values()].filter((c) => c.parent === id)) {
    await saveNote({ ...child, parent: n.parent || null }, { touch: false });
  }
  const prev = await records.get(id);
  if (prev?.remoteSha) await records.put({ ...prev, deleted: true, dirty: true, rev: (prev.rev || 0) + 1 });
  else await records.del(id);
  state.notes.delete(id);
  state.bin.delete(id);
  for (const other of [...state.notes.values()]) {
    if (other.links.includes(id) || other.suggested.some((s) => s.id === id)) {
      await saveNote({ ...other, links: other.links.filter((x) => x !== id), suggested: other.suggested.filter((s) => s.id !== id) }, { touch: false });
    }
  }
  emit({ type: 'delete', id });
  changed();
}

// Can this note go into that notebook? A sealed notebook only takes sealed
// notes (typed notes, handwritten notes and whiteboards all ask here; before
// 3 Dec 2026 only typed notes did). Returns why not, or null.
export function moveBlocked(n, notebookId) {
  const nb = state.notebooks.get(notebookId);
  if (nb?.sealed && !n?.sealed) return 'Seal the note first to move it into a sealed notebook.';
  return null;
}

// Links between notes. `auto`: made or undone by the map assistant, not you:
// the notes aren't marked as edited (before 3 Dec 2026 they were, so
// notebook lists reordered by themselves and, in a sync clash, an auto-link
// could beat a real edit made on another device). Each save works on the
// newest copy of the note (saveNote with a function), never an older one.
export async function linkNotes(a, b, { auto = false } = {}) {
  if (a === b || !state.notes.get(a) || !state.notes.get(b)) return;
  await saveNote((n) => (n && !n.links.includes(b) ? { ...n, links: [...n.links, b], suggested: n.suggested.filter((s) => s.id !== b) } : null), { id: a, touch: !auto });
  await saveNote((n) => (n && n.suggested.some((s) => s.id === a) ? { ...n, suggested: n.suggested.filter((s) => s.id !== a) } : null), { id: b, touch: false });
}
export async function unlinkNotes(a, b, { auto = false } = {}) {
  for (const [x, y] of [[a, b], [b, a]]) {
    await saveNote((n) => (n && n.links.includes(y) ? { ...n, links: n.links.filter((l) => l !== y) } : null), { id: x, touch: !auto });
  }
}
export async function dismissSuggestion(a, b) {
  for (const [x, y] of [[a, b], [b, a]]) {
    const n = state.notes.get(x);
    if (n && n.suggested.some((s) => s.id === y)) {
      await saveNote({ ...n, suggested: n.suggested.filter((s) => s.id !== y), dismissed: [...n.dismissed, y] });
    }
  }
}

export async function fileNote(id, regionId) {
  const n = state.notes.get(id);
  if (!n) return;
  await saveNote({ ...n, region: regionId, inbox: false, suggestedRegion: null });
}

// ---- Files (images) ---------------------------------------------------------

const urlCache = new Map();

export async function addFile(bytes, { sealed = false, type = 'image/jpeg' } = {}) {
  const id = uid('f');
  const kid = sealed ? 's' : 'm';
  const data = await C.encryptBytes(state.keys[kid], id, bytes);
  await files.put({ id, k: kid, type, data, rev: 1, dirty: true, deleted: false, remoteSha: null });
  changed();
  return id;
}

export async function fileBytes(id) {
  const rec = await files.get(id);
  if (!rec || rec.deleted || !rec.data?.byteLength) return null;
  const key = state.keys[rec.k];
  if (!key) return null;
  return { bytes: await C.decryptBytes(key, id, rec.data), type: rec.type || 'image/jpeg' };
}

export async function fileURL(id) {
  if (urlCache.has(id)) return urlCache.get(id);
  const f = await fileBytes(id);
  if (!f) return null;
  const url = URL.createObjectURL(new Blob([f.bytes], { type: f.type }));
  urlCache.set(id, url);
  return url;
}

export async function fileBlob(id) {
  const f = await fileBytes(id);
  return f ? new Blob([f.bytes], { type: f.type }) : null;
}

export async function deleteFile(id) {
  const rec = await files.get(id);
  if (!rec) return;
  if (rec.remoteSha) await files.put({ ...rec, deleted: true, dirty: true, data: new Uint8Array(0), rev: (rec.rev || 0) + 1 });
  else await files.del(id);
  if (urlCache.has(id)) { URL.revokeObjectURL(urlCache.get(id)); urlCache.delete(id); }
  changed();
}

export async function reencryptFile(id, toKid) {
  const rec = await files.get(id);
  if (!rec || rec.deleted || rec.k === toKid) return;
  const fromKey = state.keys[rec.k];
  const toKey = state.keys[toKid];
  if (!fromKey || !toKey) throw new Error('Unlock sealed notes first.');
  const bytes = await C.decryptBytes(fromKey, id, rec.data);
  const data = await C.encryptBytes(toKey, id, bytes);
  await files.put({ ...rec, k: toKid, data, dirty: true, rev: (rec.rev || 0) + 1 });
}

export async function setSealed(id, sealed) {
  const n = state.notes.get(id);
  if (!n || n.sealed === sealed) return n;
  if (!state.keys.s) throw new Error('Set up and unlock sealed notes first.');
  for (const f of n.files) await reencryptFile(f.id, sealed ? 's' : 'm');
  for (const r of n.recordings || []) await reencryptFile(r.fileId, sealed ? 's' : 'm');
  for (const fid of await pageFileIds(n)) await reencryptFile(fid, sealed ? 's' : 'm');
  for (const p of n.pages || []) pageCache.delete(p.id);
  return saveNote({ ...n, sealed, sealSuggested: false });
}

// ---- Notebooks ---------------------------------------------------------------

export async function saveNotebook(nb, { touch = true } = {}) {
  const b = normNotebook(nb);
  if (touch) b.updatedAt = Date.now();
  await writeRecord(b.id, b, b.sealed ? 's' : 'm');
  state.notebooks.set(b.id, b);
  emit({ type: 'notebook', id: b.id });
  changed();
  return b;
}

export const notesIn = (notebookId) => [...state.notes.values()].filter((n) => n.notebook === notebookId);

export async function deleteNotebook(id) {
  const b = state.notebooks.get(id) || (state.bin.get(id)?.kind === 'notebook' ? state.bin.get(id) : null);
  if (!b) return;
  for (const n of notesIn(id)) await deleteNote(n.id);
  // Notes deleted along with it from Recently deleted go with it.
  for (const n of [...state.bin.values()]) if (n.kind !== 'notebook' && b.binBatch && n.binBatch === b.binBatch) await deleteNote(n.id);
  if (b.cover?.photo) await deleteFile(b.cover.photo);
  const prev = await records.get(id);
  if (prev?.remoteSha) await records.put({ ...prev, deleted: true, dirty: true, rev: (prev.rev || 0) + 1 });
  else await records.del(id);
  state.notebooks.delete(id);
  state.bin.delete(id);
  emit({ type: 'delete', id });
  changed();
}

// ---- Recently deleted ----------------------------------------------------------
// Deleting a note, board or notebook puts it here for 30 days (it syncs, so
// every device sees the same list); put it back, or delete it for good.
export const BIN_DAYS = 30;
const BIN_MS = BIN_DAYS * 24 * 3600 * 1000;

async function writeBinned(item, patch) {
  const obj = { ...item, ...patch };
  await writeRecord(obj.id, obj, obj.sealed ? 's' : 'm');
  place(obj.id, obj);
  return obj;
}

// Move a note (or board) to Recently deleted. Its sub-notes move up a level,
// as they always have; its links stay, so putting it back reconnects it.
export async function binNote(id, { batch = null } = {}) {
  const n = state.notes.get(id);
  if (!n) return;
  for (const child of [...state.notes.values()].filter((c) => c.parent === id)) {
    await saveNote({ ...child, parent: n.parent || null }, { touch: false });
  }
  for (const p of n.pages || []) pageCache.delete(p.id);
  await writeBinned(n, { binnedAt: Date.now(), binBatch: batch });
  emit({ type: 'delete', id });
  changed();
}

// Move a notebook to Recently deleted. withNotes: its notes go too (and come
// back with it); otherwise they've already been moved out by the caller.
export async function binNotebook(id, { withNotes = true } = {}) {
  const b = state.notebooks.get(id);
  if (!b) return;
  const batch = uid('bin');
  if (withNotes) for (const n of notesIn(id)) await binNote(n.id, { batch });
  await writeBinned(b, { binnedAt: Date.now(), binBatch: batch });
  emit({ type: 'delete', id });
  changed();
}

// Put something back. A notebook brings back the notes deleted with it; a
// note whose notebook is still in Recently deleted comes back on its own.
export async function restore(id) {
  const item = state.bin.get(id);
  if (!item) return null;
  const back = { binnedAt: null, binBatch: null };
  if (item.kind === 'notebook') {
    await writeBinned(item, back);
    for (const n of [...state.bin.values()]) if (n.kind !== 'notebook' && item.binBatch && n.binBatch === item.binBatch) await writeBinned(n, back);
    emit({ type: 'notebook', id });
  } else {
    const nbGone = item.notebook && !state.notebooks.has(item.notebook);
    const parentGone = item.parent && !state.notes.has(item.parent);
    await writeBinned(item, { ...back, ...(nbGone ? { notebook: null, section: null, inbox: !item.region } : {}), ...(parentGone ? { parent: null } : {}) });
    emit({ type: 'note', id });
  }
  changed();
  return state.notes.get(id) || state.notebooks.get(id) || null;
}

// What's in Recently deleted, newest first, each with the days it has left.
// Notes deleted along with a notebook are listed under that notebook.
export function binItems() {
  const all = [...state.bin.values()];
  const books = new Set(all.filter((x) => x.kind === 'notebook' && x.binBatch).map((x) => x.binBatch));
  return all
    .filter((x) => x.kind === 'notebook' || !x.binBatch || !books.has(x.binBatch))
    .map((x) => ({
      item: x,
      with: x.kind === 'notebook' ? all.filter((n) => n.kind !== 'notebook' && n.binBatch && n.binBatch === x.binBatch) : [],
      daysLeft: Math.max(0, Math.ceil((x.binnedAt + BIN_MS - Date.now()) / (24 * 3600 * 1000))),
    }))
    .sort((a, b) => b.item.binnedAt - a.item.binnedAt);
}

export async function deleteForever(id) {
  const item = state.bin.get(id);
  if (!item) return;
  if (item.kind === 'notebook') await deleteNotebook(id); else await deleteNote(id);
}

// Clear out what has been in Recently deleted for 30 days: 3 s after unlock,
// every 12 hours (app.js), and when sealed notes are opened (sealed items
// are only seen then). `now` can be moved for testing.
export async function purgeBin(now = Date.now()) {
  let n = 0;
  for (const item of [...state.bin.values()]) {
    if (!state.bin.has(item.id) || now - item.binnedAt < BIN_MS) continue;
    await deleteForever(item.id);
    n++;
  }
  return n;
}

// Sealing a notebook seals every note in it, and the notebook itself.
export async function setNotebookSealed(id, sealed) {
  const b = state.notebooks.get(id);
  if (!b) return null;
  if (!state.keys.s) throw new Error('Set up and unlock sealed notes first.');
  for (const n of notesIn(id)) await setSealed(n.id, sealed);
  if (b.cover?.photo) await reencryptFile(b.cover.photo, sealed ? 's' : 'm');
  return saveNotebook({ ...b, sealed });
}

// Move a notebook to another region: its notes move with it.
export async function moveNotebook(id, region) {
  const b = state.notebooks.get(id);
  if (!b) return;
  for (const n of notesIn(id)) await saveNote({ ...n, region, inbox: !region, suggestedRegion: null }, { touch: false });
  await saveNotebook({ ...b, region });
}

// ---- Handwritten pages ------------------------------------------------------
// Each page's ink, stickers and text boxes live in their own encrypted file
// (files/<pageId>.bin), so only the page you touched is re-uploaded.

const pageCache = new Map();
function pageCacheDropStale() { /* pages are re-read when a remote file arrives */ }
export function forgetPageCache(id) { if (id) pageCache.delete(id); else pageCache.clear(); }

async function gzip(bytes) {
  if (typeof CompressionStream === 'function') {
    const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(cs).arrayBuffer());
  }
  const { gzipSync } = await import('../vendor/fflate.min.js');
  return gzipSync(bytes);
}
async function gunzip(bytes) {
  if (typeof DecompressionStream === 'function') {
    const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(ds).arrayBuffer());
  }
  const { gunzipSync } = await import('../vendor/fflate.min.js');
  return gunzipSync(bytes);
}

export const emptyPageData = () => ({ v: 1, strokes: [], objects: [], tomb: [], at: 0 });

export async function decodePageBytes(bytes) {
  const raw = bytes[0] === 0x1f && bytes[1] === 0x8b ? await gunzip(bytes) : bytes;
  const data = JSON.parse(fromUtf8(raw));
  return { ...emptyPageData(), ...data };
}

// A page's data if it's already loaded (no waiting), else null.
export const peekPage = (pageId) => pageCache.get(pageId) || null;

export async function loadPage(pageId) {
  if (pageCache.has(pageId)) return pageCache.get(pageId);
  const rec = await files.get(pageId);
  if (rec && !rec.deleted && !state.keys[rec.k]) throw new Error('Unlock sealed notes first.');
  const f = await fileBytes(pageId);
  const data = f ? await decodePageBytes(f.bytes) : emptyPageData();
  pageCache.set(pageId, data);
  return data;
}

export async function encodePageBytes(data) {
  return gzip(utf8(JSON.stringify(data)));
}

export async function savePage(pageId, data, { sealed = false } = {}) {
  const kid = sealed ? 's' : 'm';
  const key = state.keys[kid];
  if (!key) throw new Error('Unlock sealed notes first.');
  const stamped = { ...data, at: Date.now() };
  const enc = await C.encryptBytes(key, pageId, await encodePageBytes(stamped));
  const prev = await files.get(pageId);
  await files.put({ id: pageId, k: kid, type: 'application/x-ink', data: enc, rev: (prev?.rev || 0) + 1, dirty: true, deleted: false, remoteSha: prev?.remoteSha || null });
  pageCache.set(pageId, stamped);
  changed();
  return stamped;
}

// Every file a handwritten note owns: page ink, page backgrounds, and photos
// placed on pages.
export async function pageFileIds(n) {
  const out = new Set();
  for (const p of n.pages || []) {
    out.add(p.id);
    if (p.bg) out.add(p.bg);
    if (p.pdf?.file) out.add(p.pdf.file); // shared by the pages of one PDF
    try {
      const d = await loadPage(p.id);
      for (const o of d.objects || []) if (o.fileId) out.add(o.fileId);
    } catch { /* page not downloaded yet */ }
  }
  return [...out];
}

// Is this original PDF still used by a page of some note (leaving out one
// page, or one whole note)?
export function pdfInUse(fileId, { page = null, note = null } = {}) {
  for (const n of state.notes.values()) {
    if (n.id === note) continue;
    for (const p of n.pages || []) if (p.pdf?.file === fileId && p.id !== page) return true;
  }
  return false;
}

// ---- Removed on another device, kept here ------------------------------------
// A note or notebook missing from the GitHub copy that was NOT in this
// device's Recently deleted (things deleted on purpose go there first, and
// that syncs). sync.js keeps it in Recently deleted here, as a copy only this
// device has (`localOnly`: not uploaded, and gone for good after 30 days like
// anything else there); putting it back uploads it again, files included.
// Returns the ids of the files it owns, or null if it can't be kept here.
export async function keepRemoved(id) {
  const n = state.notes.get(id) || state.notebooks.get(id);
  if (!n) return null;
  const kid = n.sealed ? 's' : 'm';
  if (!state.keys[kid]) return null;
  const obj = { ...n, binnedAt: Date.now(), binBatch: null };
  await writeRecord(id, obj, kid);
  const rec = await records.get(id);
  await records.put({ ...rec, dirty: false, remoteSha: null, localOnly: true });
  place(id, obj);
  const ids = new Set([...(n.files || []).map((f) => f.id), ...(n.recordings || []).map((r) => r.fileId).filter(Boolean), ...await pageFileIds(n)]);
  if (n.cover?.photo) ids.add(n.cover.photo);
  return [...ids];
}

export function revokeFileURLs() {
  for (const u of urlCache.values()) URL.revokeObjectURL(u);
  urlCache.clear();
}

// ---- Sealed notes ----------------------------------------------------------

// The sealed key: from the sealed lock file, or, if that doesn't open with
// this passphrase (a lock file from GitHub that may be fake), from the one
// this device had before (see remoteKeyring).
async function sealedKey(passphrase) {
  try { return await C.unwrapKey(state.keyring.sealed, passphrase); } catch (e) {
    const prev = await meta.get('sealedPrev');
    if (!prev) throw e;
    const key = await C.unwrapKey(prev, passphrase);
    state.keyring = { ...state.keyring, sealed: prev };
    await meta.set('keyring', state.keyring);
    await meta.set('keyringDirty', true); // put the working one back on GitHub
    await meta.del('sealedPrev');
    return key;
  }
}

export const sealedState = () => (!state.keyring?.sealed ? 'none' : state.keys.s ? 'open' : 'locked');

export async function setupSealed(passphrase) {
  const { wrapped, key } = await C.newWrappedKey(passphrase);
  state.keyring = { ...state.keyring, sealed: wrapped, updatedAt: Date.now() };
  await meta.set('keyring', state.keyring);
  await meta.set('keyringDirty', true);
  state.keys.s = key;
  emit({ type: 'sealed' });
  changed();
}

export async function unlockSealed(passphrase) {
  if (!state.keyring?.sealed) throw new Error('Sealed notes aren’t set up yet.');
  state.keys.s = await sealedKey(passphrase);
  for (const r of await records.all()) {
    if (r.deleted || r.env?.k !== 's') continue;
    try { place(r.id, await C.decryptJSON(state.keys.s, r.id, r.env)); } catch { /* skip */ }
  }
  state.hiddenSealed = 0;
  pageCache.clear();
  emit({ type: 'sealed' });
  // Sealed things in Recently deleted are only seen while sealed notes are
  // open, so their 30 days are checked now too (purgeBin otherwise missed them).
  purgeBin().catch((e) => console.warn('purge', e));
}

export function lockSealed() {
  state.keys.s = null;
  let hidden = 0;
  for (const n of [...state.notes.values()]) {
    if (n.sealed) { state.notes.delete(n.id); hidden++; for (const p of n.pages) pageCache.delete(p.id); }
  }
  for (const b of [...state.notebooks.values()]) if (b.sealed) state.notebooks.delete(b.id);
  for (const x of [...state.bin.values()]) if (x.sealed) state.bin.delete(x.id);
  state.hiddenSealed += hidden;
  revokeFileURLs();
  emit({ type: 'sealed' });
}

// ---- Backup / wipe ---------------------------------------------------------

// The backup: a line of JSON naming the format and holding the lock file,
// then one line per note and one per file (v2, since 30.3). It's built a
// file at a time into the download, never as one string: with 1,240 written
// pages the old single string was 283 MB, more than an iPad can hold.
// Everything in it stays encrypted. Older backups (v1, one JSON object)
// still restore.
export async function exportBackup() {
  const parts = [];
  let chunk = [];
  let size = 0;
  const add = (obj) => {
    const line = `${JSON.stringify(obj)}\n`;
    chunk.push(line);
    size += line.length;
    if (size > 4e6) { parts.push(new Blob(chunk)); chunk = []; size = 0; }
  };
  add({ format: 'second-brain-backup', v: 2, exportedAt: new Date().toISOString(), keyring: state.keyring });
  for (const r of await records.all()) if (!r.deleted) add({ r: { id: r.id, env: r.env } });
  for (const m of await files.list()) {
    if (m.deleted) continue;
    const f = await files.get(m.id);
    if (f) add({ f: { id: f.id, k: f.k, type: f.type, data: bytesToB64(f.data) } });
  }
  parts.push(new Blob(chunk));
  return new Blob(parts, { type: 'application/json' });
}

// Each line of a file, read a piece at a time.
async function eachLine(blob, fn) {
  if (!blob.stream || typeof TextDecoderStream === 'undefined') {
    for (const line of (await blob.text()).split('\n')) if (line.trim()) await fn(line);
    return;
  }
  const reader = blob.stream().pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += value;
    let from = 0;
    let i;
    while ((i = buf.indexOf('\n', from)) >= 0) {
      const line = buf.slice(from, i);
      from = i + 1;
      if (line.trim()) await fn(line);
    }
    buf = buf.slice(from);
    if (done) break;
  }
  if (buf.trim()) await fn(buf);
}

// Restore a backup file (or its text) onto this device. Nothing is written
// until the passphrase has opened its lock file.
export async function restoreBackup(source, passphrase) {
  const blob = typeof source === 'string' ? new Blob([source]) : source;
  const notBackup = () => new Error('That file isn’t a Second brain backup.');
  const rec = (r) => ({ id: r.id, env: r.env, rev: 1, dirty: true, deleted: false, remoteSha: null });
  const file = (f) => ({ id: f.id, k: f.k, type: f.type, data: b64ToBytes(f.data), rev: 1, dirty: true, deleted: false, remoteSha: null });
  let head = null;
  const recs = [];
  const fls = [];
  let bytes = 0;
  const write = async () => {
    if (recs.length) await records.putMany(recs.splice(0));
    if (fls.length) await files.putMany(fls.splice(0));
    bytes = 0;
  };
  await eachLine(blob, async (line) => {
    let x;
    try { x = JSON.parse(line); } catch { throw notBackup(); }
    if (!head) {
      if (x?.format !== 'second-brain-backup' || !x.keyring?.main) throw notBackup();
      await C.unwrapKey(x.keyring.main, passphrase); // verify before writing anything (adoptKeyring checks again)
      head = x;
      if (Array.isArray(x.records)) { // v1: everything in one object
        await records.putMany(x.records.map(rec));
        await files.putMany((x.files || []).map(file));
      }
      return;
    }
    if (x.r) recs.push(rec(x.r));
    if (x.f) { fls.push(file(x.f)); bytes += x.f.data.length; }
    if (bytes > 8e6 || recs.length >= 500 || fls.length >= 200) await write();
  });
  if (!head) throw notBackup();
  await write();
  await adoptKeyring(head.keyring, passphrase);
  await meta.set('keyringDirty', true);
}

export async function wipeDevice() {
  revokeFileURLs();
  await wipeAll();
  location.reload();
}
