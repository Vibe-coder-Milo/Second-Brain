// Encrypted sync to a private GitHub repo using the Git Data API.
// GitHub only ever receives ciphertext: notes/<id>.json, files/<id>.bin and
// keyring.json (the data keys, wrapped by your passphrases).
// Each sync is one commit, so the repo history doubles as version history.

import { meta, records, files } from './db.js';
import { state, emit, applyRemoteRecord, forgetNote, decryptEnv, saveNote, saveNotebook, CONFIG_ID, replaceConfig, remoteKeyring as takeRemoteKeyring, saveConflictCopy, keepRemoved, forgetPageCache, decodePageBytes, encodePageBytes } from './vault.js';
import * as C from './crypto.js';
import { textToB64, b64ToText, bytesToB64, b64ToBytes, debounce, toast } from './util.js';
// (bytesToB64 / b64ToBytes carry encrypted file payloads.)
import { normNotebook, hasPages, mergeConfig } from './model.js';

const apiBase = () => 'https://api.github.com';

let tokenExpiry = null; // from GitHub's answers, when readable

export class GitHub {
  constructor({ owner, repo, branch = 'main', token }) {
    Object.assign(this, { owner, repo, branch, token });
  }
  async req(method, path, body) {
    const res = await fetch(`${apiBase()}/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
    // GitHub says when the token expires (if the browser is allowed to read it).
    const exp = res.headers.get('github-authentication-token-expiration');
    if (exp) tokenExpiry = exp;
    if (!res.ok) {
      const e = new Error(`GitHub ${res.status}`);
      e.status = res.status;
      try { e.detail = (await res.json()).message; } catch { e.detail = ''; }
      // GitHub asking to slow down (too many uploads), not a problem with the token.
      const after = Number(res.headers.get('retry-after'));
      const left = res.headers.get('x-ratelimit-remaining');
      const reset = Number(res.headers.get('x-ratelimit-reset'));
      if (res.status === 429 || (res.status === 403 && (after || left === '0' || /rate limit/i.test(e.detail || '')))) {
        e.code = 'RATE_LIMIT';
        e.retryAt = after ? Date.now() + after * 1000 : left === '0' && reset ? reset * 1000 + 1000 : Date.now() + 65000;
      }
      throw e;
    }
    return res.status === 204 ? null : res.json();
  }
  repoInfo() { return this.req('GET', ''); }
  getRef() { return this.req('GET', `/git/ref/heads/${encodeURIComponent(this.branch)}`); }
  getCommit(sha) { return this.req('GET', `/git/commits/${sha}`); }
  getTree(sha, recursive = true) { return this.req('GET', `/git/trees/${sha}${recursive ? '?recursive=1' : ''}`); }
  getBlob(sha) { return this.req('GET', `/git/blobs/${sha}`); }
  createBlob(b64) { return this.req('POST', '/git/blobs', { content: b64, encoding: 'base64' }); }
  createTree(base, tree) { return this.req('POST', '/git/trees', base ? { base_tree: base, tree } : { tree }); }
  createCommit(message, tree, parents) { return this.req('POST', '/git/commits', { message, tree, parents }); }
  updateRef(sha) { return this.req('PATCH', `/git/refs/heads/${encodeURIComponent(this.branch)}`, { sha, force: false }); }
  putContents(path, b64, message) { return this.req('PUT', `/contents/${path}`, { message, content: b64, branch: this.branch }); }
}

export function explainError(e) {
  if (!navigator.onLine) return 'You’re offline. Changes are saved here and will sync later.';
  if (e?.code === 'VAULT_MISMATCH') return 'That repo holds a different vault. Pick an empty repo, or set this device up from that vault.';
  switch (e?.status) {
    case 401: return 'GitHub rejected the token. Check it hasn’t expired.';
    case 403: return 'The token can’t write to that repo. Give it Contents: Read and write access.';
    case 404: return 'Repo not found. Check the owner and name, and that the token can see it.';
    case 409: return 'The repo is empty. Add a README on GitHub, then try again.';
    default: return e?.detail || e?.message || 'Sync failed.';
  }
}

const ghFromDevice = () => {
  const s = state.device?.sync;
  return s?.token && s.owner && s.repo ? new GitHub(s) : null;
};

export const isConfigured = () => !!ghFromDevice();

function setSync(patch) {
  state.sync = { ...state.sync, ...patch };
  emit({ type: 'sync' });
}

// Fetch the repo's current tree. Returns null head for an empty repo.
async function remoteState(gh) {
  let ref;
  try {
    ref = await gh.getRef();
  } catch (e) {
    if (e.status === 409) return { head: null, treeSha: null, entries: [] }; // empty repository
    if (e.status === 404) {
      await gh.repoInfo(); // throws a clearer 404 if the repo itself is missing
      return { head: null, treeSha: null, entries: [] };
    }
    throw e;
  }
  const head = ref.object.sha;
  const commit = await gh.getCommit(head);
  const tree = await gh.getTree(commit.tree.sha);
  if (!tree.truncated) return { head, treeSha: commit.tree.sha, entries: (tree.tree || []).filter((t) => t.type === 'blob') };
  // GitHub lists at most about 100,000 files (7 MB) in one go and says so with
  // `truncated`. Anything past the cut would look deleted, so ask for each
  // folder on its own; if even one folder is too big, stop rather than guess.
  const root = await gh.getTree(commit.tree.sha, false);
  if (root.truncated) throw tooBig();
  const entries = (root.tree || []).filter((t) => t.type === 'blob');
  for (const dir of (root.tree || []).filter((t) => t.type === 'tree' && (t.path === 'notes' || t.path === 'files'))) {
    const sub = await gh.getTree(dir.sha, false);
    if (sub.truncated) throw tooBig();
    for (const t of sub.tree || []) if (t.type === 'blob') entries.push({ ...t, path: `${dir.path}/${t.path}` });
  }
  return { head, treeSha: commit.tree.sha, entries };
}
function tooBig() {
  const e = new Error('Your GitHub copy holds more files than GitHub will list at once, so sync has stopped to keep your notes safe. Nothing was changed.');
  e.code = 'TREE_TOO_BIG';
  return e;
}

export async function fetchRemoteKeyring(gh) {
  const rs = await remoteState(gh);
  const kr = rs.entries.find((e) => e.path === 'keyring.json');
  if (!kr) return null;
  const blob = await gh.getBlob(kr.sha);
  return { keyring: JSON.parse(b64ToText(blob.content)), sha: kr.sha };
}

async function pool(items, n, fn) {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(n, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  });
  await Promise.all(workers);
}

// ---- Staying within GitHub's limits --------------------------------------------
// GitHub allows about 80 uploads a minute and 500 an hour. Big imports (a
// pile of PDFs) are uploaded in batches under those limits, a few minutes
// apart; everyday edits go first, so they never wait behind an import.
const PER_MIN = 70;
const PER_HOUR = 440;
const BATCH = 60;
const UP_KEY = 'sb-gh-uploads';
const upTimes = () => { try { return (JSON.parse(localStorage.getItem(UP_KEY)) || []).filter((t) => Date.now() - t < 3600000); } catch { return []; } };
function spend(n) {
  const t = upTimes();
  const now = Date.now();
  for (let i = 0; i < n; i++) t.push(now);
  try { localStorage.setItem(UP_KEY, JSON.stringify(t.slice(-PER_HOUR * 2))); } catch { /* private mode */ }
}
// How many uploads can go now, and when more can.
export function uploadRoom() {
  const t = upTimes().sort((a, b) => a - b);
  const now = Date.now();
  const lastMin = t.filter((x) => now - x < 60000);
  const room = Math.min(BATCH, PER_MIN - lastMin.length, PER_HOUR - t.length);
  let nextAt = now;
  if (PER_HOUR - t.length <= 4) nextAt = t[Math.max(0, t.length - PER_HOUR + 8)] + 3600000;
  else if (PER_MIN - lastMin.length <= 4) nextAt = lastMin[0] + 61000;
  return { room: Math.max(0, room), nextAt };
}

// Pushes in the order to send them: each note with its files (files first,
// so a note never arrives before its pages), small bundles first.
// Which note or notebook each file belongs to.
function fileOwners() {
  const owner = new Map();
  for (const n of [...state.notes.values(), ...state.notebooks.values()]) {
    for (const f of n.files || []) owner.set(f.id, n.id);
    for (const p of n.pages || []) { owner.set(p.id, n.id); if (p.bg) owner.set(p.bg, n.id); if (p.pdf?.file) owner.set(p.pdf.file, n.id); }
    for (const r of n.recordings || []) if (r.fileId) owner.set(r.fileId, n.id);
    if (n.cover?.photo) owner.set(n.cover.photo, n.id);
  }
  return owner;
}

function orderPushes(pushes, owner = fileOwners()) {
  const bundles = new Map();
  for (const p of pushes) {
    const key = p.kind === 'notes' ? p.rec.id : owner.get(p.rec.id) || `file:${p.rec.id}`;
    if (!bundles.has(key)) bundles.set(key, []);
    bundles.get(key).push(p);
  }
  const list = [...bundles.values()].map((b) => b.sort((x, y) => (x.kind === 'notes') - (y.kind === 'notes')));
  list.sort((a, b) => a.length - b.length);
  return list.flat();
}

let resumeTimer = null;
function resumeAt(t) {
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => syncNow({ quiet: true }).catch(() => {}), Math.max(1500, t - Date.now()));
}

let running = null;
let again = false;

export function syncNow(opts) {
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce(opts);
        opts = { ...opts, quiet: true }; // a repeat is for changes made meanwhile
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function syncOnce({ quiet = false } = {}) {
  // Sync now (not quiet) or the app being put away: nothing is held back.
  const urgent = !quiet || document.visibilityState === 'hidden';
  const gh = ghFromDevice();
  if (!gh || state.status !== 'unlocked') { setSync({ state: 'off' }); return; }
  if (!navigator.onLine) { setSync({ state: 'offline', message: explainError() }); return; }
  setSync({ state: 'syncing', message: '' });
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const done = await attemptSync(gh, urgent);
      if (done) {
        const now = Date.now();
        await meta.set('lastSyncAt', now);
        if (done.left) {
          // More to upload: carry on when GitHub's limits allow.
          const { room, nextAt } = uploadRoom();
          const at = room > 8 ? Date.now() + 1500 : nextAt;
          setSync({ state: 'uploading', lastSyncAt: now, left: done.left, resumeAt: at, message: '' });
          resumeAt(at);
          return;
        }
        setSync({ state: 'idle', lastSyncAt: now, left: 0, message: '' });
        return;
      }
    }
    throw new Error('Sync kept colliding with another device. Try again in a moment.');
  } catch (e) {
    if (e.code === 'RATE_LIMIT') {
      // Not an error: wait and carry on.
      setSync({ state: 'uploading', resumeAt: e.retryAt, message: '' });
      resumeAt(e.retryAt);
      return;
    }
    console.error('sync failed', e);
    setSync({ state: navigator.onLine ? 'error' : 'offline', message: explainError(e) });
    if (!quiet) throw e;
  }
}

// One pass. Returns false if the branch moved underneath us and we should retry.
async function attemptSync(gh, urgent = true) {
  const lastHead = await meta.get('lastHead');
  const localRecs = await records.all();
  // Only each file's details: contents are read when a file is sent or
  // merged. Before v30.3 every page and picture was read into memory at
  // every sync (212 MB for 1,240 written pages), every 3 minutes.
  const localFiles = await files.list();
  const keyringDirty = !!(await meta.get('keyringDirty'));
  const owners = fileOwners();
  const held = holdWriting(urgent);
  const heldId = (kind, r) => (kind === 'notes' ? r.id : owners.get(r.id));
  const isHeld = (kind, r) => held.size > 0 && held.has(heldId(kind, r));
  const anyDirty = keyringDirty || localRecs.some((r) => r.dirty && !isHeld('notes', r)) || localFiles.some((f) => f.dirty && !isHeld('files', f));
  const heldNow = localRecs.some((r) => r.dirty && isHeld('notes', r)) || localFiles.some((f) => f.dirty && isHeld('files', f));
  if (!!state.sync.held !== heldNow) setSync({ held: heldNow });

  // Cheap check: nothing changed on either side.
  if (!anyDirty && lastHead) {
    try {
      const ref = await gh.getRef();
      if (ref.object.sha === lastHead) return true;
    } catch (e) { if (e.status !== 409) throw e; }
  }

  let { head, treeSha, entries } = await remoteState(gh);

  // Empty repo: create the first commit through the contents API.
  if (!head) {
    await gh.putContents('keyring.json', textToB64(JSON.stringify(state.keyring, null, 2)), 'Create vault');
    return false;
  }

  const remote = new Map();
  let remoteKeyring = null;
  for (const e of entries) {
    if (e.path === 'keyring.json') { remoteKeyring = e; continue; }
    const m = e.path.match(/^(notes|files)\/([A-Za-z0-9_-]+)\.(json|bin)$/);
    if (m) remote.set(`${m[1]}:${m[2]}`, e.sha);
  }

  // Keyring: make sure this repo belongs to this vault.
  const treeEntries = [];
  const keyringSha = await meta.get('keyringSha');
  if (remoteKeyring && remoteKeyring.sha !== keyringSha) {
    const rk = JSON.parse(b64ToText((await gh.getBlob(remoteKeyring.sha)).content));
    if (rk.vaultId !== state.keyring.vaultId) {
      const err = new Error('vault mismatch');
      err.code = 'VAULT_MISMATCH';
      throw err;
    }
    if (!keyringDirty) {
      // Another device changed a passphrase or set up sealed notes. A new
      // passphrase isn't trusted until it opens this vault (vault.remoteKeyring).
      await takeRemoteKeyring(rk);
      await meta.set('keyringSha', remoteKeyring.sha);
    }
  }
  let pushKeyring = keyringDirty || !remoteKeyring;

  // ---- Work out what to pull and push.
  const pulls = [];
  const pushes = [];
  const deletes = [];
  const conflicts = [];
  const fileConflicts = [];
  const localGone = [];
  const seen = new Set();
  let sealedWaiting = 0;

  const plan = (kind, list) => {
    for (const r of list) {
      const key = `${kind}:${r.id}`;
      seen.add(key);
      const rs = remote.get(key);
      // Kept here after another device removed it (vault.keepRemoved): not
      // uploaded while it's in Recently deleted. Put back, the note is saved
      // again (and so uploaded); its files go up with it.
      if (r.localOnly && !rs) {
        if (kind === 'files' && (state.notes.has(r.owner) || state.notebooks.has(r.owner))) pushes.push({ kind, rec: r });
        continue;
      }
      if (r.deleted) {
        if (!rs) localGone.push({ kind, id: r.id });
        else if (!r.remoteSha || rs === r.remoteSha) deletes.push({ kind, id: r.id });
        else pulls.push({ kind, id: r.id, sha: rs }); // edited elsewhere after we deleted: keep the edit
        continue;
      }
      if (rs) {
        if (rs !== r.remoteSha) {
          if (r.dirty && kind === 'notes') conflicts.push({ rec: r, sha: rs });
          else if (r.dirty && kind === 'files' && r.type === 'application/x-ink') fileConflicts.push({ rec: r, sha: rs });
          else if (r.dirty) pushes.push({ kind, rec: r });
          else pulls.push({ kind, id: r.id, sha: rs });
        } else if (r.dirty) pushes.push({ kind, rec: r });
      } else if (r.remoteSha && !r.dirty) {
        localGone.push({ kind, id: r.id }); // deleted on another device
      } else {
        pushes.push({ kind, rec: r });
      }
    }
  };
  plan('notes', localRecs);
  plan('files', localFiles);
  // The note being written waits (see holdWriting).
  if (held.size) {
    for (let i = pushes.length - 1; i >= 0; i--) {
      const id = heldId(pushes[i].kind, pushes[i].rec);
      if (!held.has(id)) continue;
      pushes.splice(i, 1);
      if (!heldSince.has(id)) heldSince.set(id, Date.now());
    }
  }
  for (const [key, sha] of remote) {
    if (seen.has(key)) continue;
    const [kind, id] = key.split(':');
    pulls.push({ kind, id, sha });
  }

  // ---- Pull (notes first, so files can be matched to them).
  await pool(pulls.filter((p) => p.kind === 'notes'), 4, async (p) => {
    const env = JSON.parse(b64ToText((await gh.getBlob(p.sha)).content));
    const rec = { id: p.id, env, rev: 1, dirty: false, deleted: false, remoteSha: p.sha };
    await records.put(rec);
    await applyRemoteRecord(rec);
  });
  await pool(pulls.filter((p) => p.kind === 'files'), 3, async (p) => {
    // Never over a change made here that the details list missed.
    const cur = await files.get(p.id);
    if (cur?.dirty && !cur.deleted) { await files.put(cur); return; }
    const { k, data } = unpackFile(b64ToBytes((await gh.getBlob(p.sha)).content));
    await files.put({ id: p.id, k, type: fileType(p.id), data, rev: 1, dirty: false, deleted: false, remoteSha: p.sha });
    forgetPageCache(p.id);
    emit({ type: 'page', id: p.id });
  });

  // ---- Handwritten pages edited on two devices: keep both sets of ink.
  for (const { rec: brief, sha } of fileConflicts) {
    const rec = await files.get(brief.id);
    if (!rec) continue;
    try {
      const { k, data } = unpackFile(b64ToBytes((await gh.getBlob(sha)).content));
      const key = state.keys[k];
      const mine = state.keys[rec.k];
      // Sealed page while sealed notes are locked: wait (pushing ours would
      // throw away the writing done on the other device).
      if (!key || !mine) { sealedWaiting++; continue; }
      const theirs = await decodePageBytes(await C.decryptBytes(key, rec.id, data));
      const ours = await decodePageBytes(await C.decryptBytes(mine, rec.id, rec.data));
      const merged = mergePageData(ours, theirs);
      const enc = await C.encryptBytes(mine, rec.id, await encodePageBytes(merged));
      const next = { ...rec, data: enc, rev: (rec.rev || 0) + 1, dirty: true, remoteSha: sha };
      await files.put(next);
      forgetPageCache(rec.id);
      emit({ type: 'page', id: rec.id });
      pushes.push({ kind: 'files', rec: next });
    } catch (e) {
      console.warn('page merge failed', e);
      pushes.push({ kind: 'files', rec });
    }
  }

  // ---- Conflicts. If only OCR results differ, merge quietly. Otherwise the
  // newer version wins and the other is kept as a copy in the inbox.
  for (const { rec, sha } of conflicts) {
    const env = JSON.parse(b64ToText((await gh.getBlob(sha)).content));
    if (rec.id === CONFIG_ID) {
      // Settings changed on both devices: merge them setting by setting.
      const theirs = state.keys.m ? await C.decryptJSON(state.keys.m, CONFIG_ID, env).catch(() => null) : null;
      await records.put({ ...rec, remoteSha: sha });
      if (theirs) await replaceConfig(mergeConfig(state.config, theirs));
      pushes.push({ kind: 'notes', rec: await records.get(CONFIG_ID) });
      continue;
    }
    // A sealed note changed on two devices while sealed notes are locked here:
    // leave it until they're open (keeping ours now would lose the other one).
    if ((env.k === 's' || rec.env?.k === 's') && !state.keys.s) { sealedWaiting++; continue; }
    const remoteNote = await decryptEnv(rec.id, env).catch(() => null);
    const localNote = state.notes.get(rec.id) || state.notebooks.get(rec.id) || (await decryptEnv(rec.id, rec.env).catch(() => null));
    if (!remoteNote || !localNote) {
      pushes.push({ kind: 'notes', rec: { ...rec, remoteSha: sha } }); // can't compare: keep ours
      continue;
    }
    // Notebooks and handwritten notes merge instead of making copies: their
    // content lives in page files, which merge on their own.
    if (remoteNote.kind === 'notebook' || localNote.kind === 'notebook' || (hasPages(remoteNote) && remoteNote.kind === localNote.kind)) {
      await records.put({ ...rec, remoteSha: sha });
      const merged = remoteNote.kind === 'notebook' || localNote.kind === 'notebook'
        ? await saveNotebook(mergeNotebook(localNote, remoteNote), { touch: false })
        : await saveNote(mergeInk(localNote, remoteNote), { touch: false });
      pushes.push({ kind: 'notes', rec: await records.get(merged.id) });
      continue;
    }
    if (sameContent(localNote, remoteNote)) {
      await records.put({ ...rec, remoteSha: sha });
      const saved = await saveNote(mergeOcr(localNote, remoteNote), { touch: false });
      pushes.push({ kind: 'notes', rec: await records.get(saved.id) });
      continue;
    }
    const remoteNewer = remoteNote.updatedAt > localNote.updatedAt;
    const loser = remoteNewer ? localNote : remoteNote;
    const recs = mergeRecordings(localNote.recordings, remoteNote.recordings);
    const winner = remoteNewer ? remoteNote : localNote;
    if (recs.length !== (winner.recordings || []).length) {
      // Keep recordings from both versions on the note that wins.
      await records.put({ ...rec, remoteSha: sha });
      const saved = await saveNote({ ...winner, recordings: recs }, { touch: false });
      pushes.push({ kind: 'notes', rec: await records.get(saved.id) });
    } else if (remoteNewer) {
      const r2 = { id: rec.id, env, rev: (rec.rev || 0) + 1, dirty: false, deleted: false, remoteSha: sha };
      await records.put(r2);
      await applyRemoteRecord(r2);
    } else {
      pushes.push({ kind: 'notes', rec: { ...rec, remoteSha: sha } });
    }
    const copy = await saveConflictCopy(loser);
    pushes.push({ kind: 'notes', rec: await records.get(copy.id) });
  }

  // ---- Push (in batches within GitHub's limits).
  const pushed = [];
  let left = 0;
  if (pushes.length || deletes.length || pushKeyring) {
    const { room, nextAt } = uploadRoom();
    const take = Math.max(0, room - 3 - (pushKeyring ? 1 : 0)); // the tree, commit and ref count too
    if (!take && pushes.length) {
      const e = new Error('Waiting for GitHub');
      e.code = 'RATE_LIMIT';
      e.retryAt = nextAt;
      throw e;
    }
    const ordered = orderPushes(pushes, owners);
    const batch = ordered.slice(0, take);
    left = ordered.length - batch.length;
    pushes.length = 0;
    pushes.push(...batch);
    spend(batch.length + 3 + (pushKeyring ? 1 : 0));
    await pool(pushes, 4, async ({ kind, rec: brief }) => {
      // A file's contents are read only now, one at a time.
      const rec = kind === 'files' ? await files.get(brief.id) : brief;
      if (!rec) return;
      const content = kind === 'notes' ? textToB64(JSON.stringify(rec.env)) : bytesToB64(packFile(rec));
      const blob = await gh.createBlob(content);
      treeEntries.push({ path: `${kind}/${rec.id}.${kind === 'notes' ? 'json' : 'bin'}`, mode: '100644', type: 'blob', sha: blob.sha });
      pushed.push({ kind, id: rec.id, rev: rec.rev, sha: blob.sha });
    });
    for (const d of deletes) {
      treeEntries.push({ path: `${d.kind}/${d.id}.${d.kind === 'notes' ? 'json' : 'bin'}`, mode: '100644', type: 'blob', sha: null });
    }
    let keyringBlob = null;
    if (pushKeyring) {
      keyringBlob = await gh.createBlob(textToB64(JSON.stringify(state.keyring, null, 2)));
      treeEntries.push({ path: 'keyring.json', mode: '100644', type: 'blob', sha: keyringBlob.sha });
    }
    const tree = await gh.createTree(treeSha, treeEntries);
    const n = pushes.filter((p) => p.kind === 'notes').length;
    const f = pushes.length - n;
    const parts = [];
    if (n) parts.push(`${n} note${n === 1 ? '' : 's'}`);
    if (f) parts.push(`${f} file${f === 1 ? '' : 's'}`);
    if (deletes.length) parts.push(`${deletes.length} deleted`);
    if (pushKeyring && !parts.length) parts.push('keys');
    const commit = await gh.createCommit(`Sync: ${parts.join(', ')}`, tree.sha, [head]);
    try {
      await gh.updateRef(commit.sha);
    } catch (e) {
      if (e.status === 422 || e.status === 409) return false; // someone else pushed first
      throw e;
    }
    head = commit.sha;

    for (const p of pushed) {
      const table = p.kind === 'notes' ? records : files;
      const cur = await table.get(p.id);
      if (!cur) continue;
      await table.put({ ...cur, remoteSha: p.sha, dirty: cur.rev === p.rev ? false : cur.dirty, localOnly: false });
    }
    for (const d of deletes) await (d.kind === 'notes' ? records : files).del(d.id);
    if (keyringBlob) {
      await meta.set('keyringSha', keyringBlob.sha);
      await meta.set('keyringDirty', false);
    }
  }

  // ---- Things deleted on other devices. Deleting on purpose goes through
  // Recently deleted (which syncs), so a note deleted for good elsewhere is
  // normally in Recently deleted here too. One that isn't was removed some
  // other way: it's kept in Recently deleted here for 30 days (unless it's
  // an empty note), and if more than MASS_REMOVAL go at once nothing is
  // removed until the owner says so (Today shows the question). Before
  // 10 Dec 2026 they were all removed at once, so a bug, an old app version
  // or someone with the token emptying the GitHub copy emptied every device.
  // Sealed ones wait while sealed notes are locked (it can't tell which).
  const recById = new Map(localRecs.map((r) => [r.id, r]));
  const fileById = new Map(localFiles.map((f) => [f.id, f]));
  const sealedLocked = (r) => !state.keys.s && (r?.env?.k === 's' || r?.k === 's');
  const goneNotes = localGone.filter((g) => g.kind === 'notes' && !sealedLocked(recById.get(g.id)));
  const goneFiles = localGone.filter((g) => g.kind === 'files' && !sealedLocked(fileById.get(g.id)));
  const unexpected = new Set(goneNotes.filter((g) => !state.bin.has(g.id) && (state.notes.has(g.id) || state.notebooks.has(g.id))).map((g) => g.id));
  if (unexpected.size > MASS_REMOVAL) {
    await holdRemovals({ notes: goneNotes.map((g) => g.id), files: goneFiles.map((g) => g.id), unexpected: unexpected.size });
  } else {
    if (state.sync.removals) await holdRemovals(null);
    const keepFiles = new Map(); // file id -> the note it belongs to
    let kept = 0;
    for (const g of goneNotes) {
      if (unexpected.has(g.id) && !looksEmpty(state.notes.get(g.id) || state.notebooks.get(g.id))) {
        const ids = await keepRemoved(g.id);
        if (ids) { for (const f of ids) keepFiles.set(f, g.id); kept++; continue; }
      }
      await records.del(g.id);
      forgetNote(g.id);
    }
    for (const g of goneFiles) {
      const cur = keepFiles.has(g.id) && await files.get(g.id);
      if (cur) await files.put({ ...cur, dirty: false, remoteSha: null, localOnly: true, owner: keepFiles.get(g.id) });
      else await files.del(g.id);
    }
    if (kept) toast(`${kept === 1 ? 'A note' : `${kept} notes`} removed on another device ${kept === 1 ? 'is' : 'are'} in Recently deleted here, kept for 30 days.`);
  }
  setSync({ sealedWaiting });

  await meta.set('lastHead', head);
  if (pulls.length || conflicts.length || localGone.length) emit({ type: 'remote' });
  return left ? { left } : true;
}

// An empty note nobody wrote in (handwritten notes and whiteboards left
// unwritten are deleted directly, without Recently deleted).
function looksEmpty(n) {
  if (!n || n.kind === 'notebook') return false;
  if ((n.files || []).length || (n.recordings || []).length) return false;
  if (n.kind === 'ink' || n.kind === 'board') return /^(Notes|Whiteboard), /.test(n.title || '');
  return !(n.body || '').trim() && (n.titleAuto || !(n.title || '').trim());
}

// ---- Many removed at once: held until the owner decides ----------------------
export const MASS_REMOVAL = 20;
async function holdRemovals(v) {
  await meta.set('removalsHeld', v || null);
  setSync({ removals: v || null });
}
// "Keep them": they go back to GitHub at the next sync.
export async function keepRemovals() {
  const h = state.sync.removals;
  if (!h) return;
  for (const id of h.notes) { const r = await records.get(id); if (r) await records.put({ ...r, dirty: true, remoteSha: null }); }
  for (const id of h.files) { const f = await files.get(id); if (f) await files.put({ ...f, dirty: true, remoteSha: null }); }
  await holdRemovals(null);
  await syncNow();
}
// "Remove them here too": as the other devices did.
export async function applyRemovals() {
  const h = state.sync.removals;
  if (!h) return;
  for (const id of h.notes) { await records.del(id); forgetNote(id); }
  for (const id of h.files) await files.del(id);
  await holdRemovals(null);
  emit({ type: 'remote' });
}

const CONTENT_KEYS = ['body', 'doc', 'font', 'kind', 'notebook', 'section', 'parent', 'daily', 'type', 'region', 'inbox', 'sealed', 'tags', 'links', 'url', 'chat', 'suggestedRegion', 'dismissed', 'props'];
function sameContent(a, b) {
  const pick = (n) => {
    const o = Object.fromEntries(CONTENT_KEYS.map((k) => [k, n[k]]));
    o.files = n.files.map((f) => f.id);
    if (!a.titleAuto && !b.titleAuto) o.title = n.title;
    return JSON.stringify(o);
  };
  return pick(a) === pick(b);
}
function mergeOcr(local, remote) {
  const files = local.files.map((f) => {
    const r = remote.files.find((x) => x.id === f.id);
    return f.ocrStatus === 'pending' && r && r.ocrStatus !== 'pending' ? r : f;
  });
  const title = local.title || remote.title;
  const suggested = [...local.suggested, ...remote.suggested.filter((s) => !local.suggested.some((x) => x.id === s.id))];
  return { ...local, files, title, suggested, recordings: mergeRecordings(local.recordings, remote.recordings), updatedAt: Math.max(local.updatedAt, remote.updatedAt) };
}

function newerFirst(a, b) { return (a.updatedAt || 0) >= (b.updatedAt || 0) ? [a, b] : [b, a]; }
function unionBy(list, key) {
  const seen = new Set();
  return list.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; });
}
function mergeNotebook(a, b) {
  const [win, lose] = newerFirst(normNotebook(a), normNotebook(b));
  return { ...win, sections: unionBy([...win.sections, ...lose.sections], (s) => s.id) };
}
function mergeRecordings(a, b) {
  const byId = new Map();
  for (const r of [...(a || []), ...(b || [])]) {
    const cur = byId.get(r.id);
    if (!cur || (!cur.transcript && r.transcript) || (r.transcript?.at || 0) > (cur.transcript?.at || 0)) byId.set(r.id, r);
  }
  return [...byId.values()].sort((x, y) => x.start - y.start);
}
function mergeInk(a, b) {
  const [win, lose] = newerFirst(a, b);
  const tomb = [...new Set([...(win.pageTomb || []), ...(lose.pageTomb || [])])];
  // A page made longer on either device (endless scroll) keeps the longer height.
  const longest = new Map([...win.pages, ...lose.pages].map((p) => [p.id, 0]));
  for (const p of [...win.pages, ...lose.pages]) longest.set(p.id, Math.max(longest.get(p.id), p.h || 0));
  const pages = unionBy([...win.pages, ...lose.pages], (p) => p.id).filter((p) => !tomb.includes(p.id)).map((p) => (p.h ? { ...p, h: longest.get(p.id) } : p));
  // Handwriting read on either device: keep the newer reading of each page.
  const hw = { ...(lose.hw || {}) };
  for (const [k, v] of Object.entries(win.hw || {})) if (!hw[k] || (v.at || 0) >= (hw[k].at || 0)) hw[k] = v;
  return { ...win, pages, pageTomb: tomb, hw, links: [...new Set([...win.links, ...lose.links])], recordings: mergeRecordings(win.recordings, lose.recordings) };
}
// Union of two versions of a page: strokes are never edited in place (a moved
// stroke gets a new id), erased ones are remembered, and for stickers and text
// boxes the most recently changed copy wins.
export function mergePageData(a, b) {
  const tomb = [...new Set([...(a.tomb || []), ...(b.tomb || [])])];
  const dead = new Set(tomb);
  const strokes = unionBy([...(a.strokes || []), ...(b.strokes || [])], (s) => s.id).filter((s) => !dead.has(s.id));
  const objs = new Map();
  for (const o of [...(a.objects || []), ...(b.objects || [])]) {
    if (dead.has(o.id)) continue;
    const cur = objs.get(o.id);
    if (!cur || (o.t || 0) > (cur.t || 0)) objs.set(o.id, o);
  }
  return { ...a, strokes, objects: [...objs.values()], tomb, at: Math.max(a.at || 0, b.at || 0) };
}

// Remote file layout: one byte naming the key ('m' main, 's' sealed), then iv||ciphertext.
function packFile(rec) {
  const out = new Uint8Array(1 + rec.data.byteLength);
  out[0] = rec.k === 's' ? 0x73 : 0x6d;
  out.set(new Uint8Array(rec.data), 1);
  return out;
}
function unpackFile(bytes) {
  return { k: bytes[0] === 0x73 ? 's' : 'm', data: bytes.slice(1) };
}
function fileType(fileId) {
  if (fileId.startsWith('p_')) return 'application/x-ink';
  for (const n of state.notes.values()) {
    const f = n.files.find((x) => x.id === fileId);
    if (f?.type) return f.type;
    const r = (n.recordings || []).find((x) => x.fileId === fileId);
    if (r) return r.mime;
  }
  return 'image/jpeg';
}

// ---- Scheduling ----------------------------------------------------------

const soon = debounce(() => { pendingLocal = false; syncNow({ quiet: true }).catch(() => {}); }, 4000);
// While the app is hidden (just put away), a change goes at once: iPadOS soon
// pauses a hidden app. The open note saves itself as the app is hidden, after
// the check below on hiding, so those last words come through here.
const atOnce = debounce(() => { pendingLocal = false; syncNow({ quiet: true }).catch(() => {}); }, 150);
let pendingLocal = false; // a change is waiting for the 4-second pause
// ---- The note being written --------------------------------------------------
// A handwritten page is one file, sent whole each time it changes, and GitHub
// keeps every copy. Sent after every 4-second pause, a page written for a
// quarter of an hour went up dozens of times (about ten times its size in
// the GitHub copy). So while a handwritten note or whiteboard is open its
// changes go up at most every HOLD_MS, and at once when you leave it, put the
// app away or tap Sync now. They're saved on the device all along.
export const HOLD_MS = 5 * 60 * 1000;
const writingNow = new Map(); // note id -> screens showing it
const heldSince = new Map(); // note id -> when its changes were first held back
export function writingIn(id, on) {
  if (!id) return;
  const n = (writingNow.get(id) || 0) + (on ? 1 : -1);
  if (n > 0) { writingNow.set(id, n); return; }
  writingNow.delete(id);
  heldSince.delete(id);
  if (state.sync.held) scheduleSync(); // left the note: send what waited
}
function holdWriting(urgent) {
  const out = new Set();
  if (urgent) { heldSince.clear(); return out; }
  const now = Date.now();
  for (const id of writingNow.keys()) {
    if (heldSince.has(id) && now - heldSince.get(id) >= HOLD_MS) { heldSince.delete(id); continue; }
    out.add(id);
  }
  return out;
}

export function scheduleSync() {
  if (!isConfigured()) return;
  pendingLocal = true;
  if (document.visibilityState === 'hidden') { soon.cancel(); atOnce(); } else soon();
}

let timer = null;
export function startAutoSync() {
  if (timer) return;
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') syncNow({ quiet: true }).catch(() => {});
  }, 3 * 60 * 1000);
  window.addEventListener('online', () => syncNow({ quiet: true }).catch(() => {}));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow({ quiet: true }).catch(() => {});
    // Leaving the app (home screen, another app, closing the tab) right after a
    // change: send it now. iPadOS pauses a hidden app, so a sync left waiting
    // would only go out the next time the app is opened.
    else if (pendingLocal) { soon.cancel(); pendingLocal = false; syncNow({ quiet: true }).catch(() => {}); }
  });
  meta.get('lastSyncAt').then((t) => { if (t) setSync({ lastSyncAt: t }); });
  meta.get('removalsHeld').then((v) => { if (v) setSync({ removals: v }); });
  if (isConfigured()) {
    setSync({ state: 'idle' });
    syncNow({ quiet: true }).catch(() => {});
  }
}

// Check a repo before saving settings: returns { remoteKeyring } or throws.
export async function probe(cfg) {
  const gh = new GitHub(cfg);
  await gh.repoInfo();
  const r = await fetchRemoteKeyring(gh);
  return { remoteKeyring: r?.keyring || null, sha: r?.sha || null };
}

// ---- Version history ------------------------------------------------------------
// Every sync is a commit, so the commits that touched a note's file are its
// versions. GitHub only has ciphertext; each version is decrypted here.

export async function fileVersions(path, { limit = 40 } = {}) {
  const gh = ghFromDevice();
  if (!gh) return null;
  const list = await gh.req('GET', `/commits?path=${encodeURIComponent(path)}&sha=${encodeURIComponent(gh.branch)}&per_page=${limit}`);
  return (list || []).map((c) => ({ sha: c.sha, date: Date.parse(c.commit?.committer?.date || c.commit?.author?.date || '') || 0 }));
}

async function bytesAt(path, ref) {
  const gh = ghFromDevice();
  if (!gh) throw new Error('Sync is off.');
  const meta = await gh.req('GET', `/contents/${path}?ref=${encodeURIComponent(ref)}`);
  const b64 = meta?.content ? meta.content.replace(/\s+/g, '') : (await gh.getBlob(meta.sha)).content;
  return b64ToBytes(b64);
}

export async function noteAt(id, ref) {
  const env = JSON.parse(new TextDecoder().decode(await bytesAt(`notes/${id}.json`, ref)));
  return decryptEnv(id, env);
}

export async function pageAt(pageId, ref) {
  const { k, data } = unpackFile(await bytesAt(`files/${pageId}.bin`, ref));
  const key = state.keys[k];
  if (!key) throw new Error('Unlock sealed notes to see this version.');
  return decodePageBytes(await C.decryptBytes(key, pageId, data));
}

// ---- Sync health ------------------------------------------------------------
// Things the owner should know before sync stops quietly (shown on Today and
// in Settings): the GitHub token expiring within a week (the date entered in
// Settings, or the one GitHub gives), and this device not having synced for
// three days. Plain sentences; the `act` says which button goes with it.
export const TOKEN_WARN_DAYS = 7;
export const STALE_DAYS = 3;
export function tokenExpiresAt() {
  const set = state.device?.sync?.expires;
  const t = set ? Date.parse(`${set}T23:59:59`) : tokenExpiry ? Date.parse(tokenExpiry.replace(' UTC', 'Z').replace(' ', 'T')) : NaN;
  return Number.isFinite(t) ? t : null;
}
export function syncNotices(now = Date.now()) {
  const out = [];
  if (!state.device?.sync?.token) return out;
  const held = state.sync.removals;
  if (held) {
    const k = held.unexpected || held.notes.length;
    out.push({ kind: 'removals', text: `Your GitHub copy no longer has ${k} notes that are on this device, so nothing has been removed here. Keep them (they go back to GitHub), or remove them here too.`, act: 'removals' });
  }
  if (state.sync.sealedWaiting) out.push({ kind: 'sealed', text: 'A sealed note was changed on this device and another one. Open sealed notes so both versions can be kept.', act: 'sealed' });
  const exp = tokenExpiresAt();
  if (exp) {
    const day0 = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const days = Math.round((day0(exp) - day0(now)) / 86400000); // calendar days: 6 Dec is 3 days from 3 Dec
    const when = new Date(exp).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    if (exp <= now) out.push({ kind: 'token', text: `Your GitHub sync key expired on ${when}. Make a new one on GitHub and paste it in Settings, Sync, so your devices keep in step.`, act: 'settings' });
    else if (days <= TOKEN_WARN_DAYS) out.push({ kind: 'token', text: `Your GitHub sync key expires on ${when} (${days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}). Make a new one on GitHub and paste it in Settings, Sync.`, act: 'settings' });
  }
  const last = state.sync.lastSyncAt;
  if (last && now - last > STALE_DAYS * 86400000) {
    const days = Math.floor((now - last) / 86400000);
    out.push({ kind: 'stale', text: `This device last synced ${days} days ago, so it may be missing changes from your other devices.`, act: 'sync' });
  }
  return out;
}
