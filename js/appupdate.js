// Keeping the app up to date. The service worker fetches a new version in the
// background; this checks for one whenever the app comes back to the screen,
// and offers to switch to it straight away (or does, if the app is locked).

import { state } from './vault.js';

let reg = null;
let waitingUpdate = false;

// A new version is downloaded in the background and then waits (see sw.js):
// the bar offers to switch, or, while the app is locked, it switches at once.
export function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  // The new version has taken over: reload into it (not on the very first install).
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').then((r) => {
    reg = r;
    if (r.waiting && hadController) ready(); // downloaded last time, still waiting
    else if (!r.waiting) sessionStorage.removeItem(RELOADS); // switched: start counting afresh
    // Looked again a moment later: a version that finished downloading while
    // this page was loading could be missed (t6w, about 1 run in 8).
    setTimeout(lookAgain, 1500);
    r.addEventListener('updatefound', () => {
      const w = r.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) ready();
      });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
    setInterval(() => checkForUpdate(), 30 * 60 * 1000);
  }).catch(() => {});
}

// A version waiting (and this page is running an older one): offer or switch.
function lookAgain() {
  if (reg?.waiting && navigator.serviceWorker.controller) ready();
}

function ready() {
  waitingUpdate = true;
  // Locked (or still starting): nothing to lose, switch now.
  if (state.status === 'locked' || state.status === 'loading') { switchNow(); return; }
  showBar();
}

// Ask the waiting version to take over; the page reloads on `controllerchange`.
// Asked again every 2 s until it has: a request sent while the page is still
// loading can be dropped (seen in about 1 run in 3 of t6w), and then the app
// stayed on the old version at the lock screen.
// Chromium sometimes leaves the new version waiting however often it is asked
// (t6w, about 1 run in 4); loading the page again lets it take over. So after
// 8 s the page reloads, at most twice per session, and at the lock screen only
// while nothing is typed in the passphrase box.
let asking = null;
let askedAt = 0;
let pressed = false;
const RELOADS = 'sb-update-reloads';
function stuck() {
  const n = Number(sessionStorage.getItem(RELOADS) || 0);
  if (n >= 2) return;
  const typing = [...document.querySelectorAll('input, textarea')].some((x) => x.value);
  if (!pressed && (state.status === 'unlocked' || typing)) return;
  sessionStorage.setItem(RELOADS, String(n + 1));
  location.reload();
}
function switchNow({ now = false } = {}) {
  if (now) pressed = true;
  if (!reg?.waiting) { location.reload(); return; }
  if (!askedAt) askedAt = Date.now();
  const ask = () => {
    if (!reg?.waiting) { clearInterval(asking); asking = null; return; }
    reg.waiting.postMessage({ type: 'activate' });
    if (Date.now() - askedAt > 8000) stuck();
  };
  ask();
  if (!asking) asking = setInterval(ask, 2000);
}

function showBar() {
  if (document.getElementById('update-bar')) return;
  const bar = document.createElement('div');
  bar.id = 'update-bar';
  bar.className = 'update-bar';
  bar.setAttribute('role', 'status');
  bar.innerHTML = '<span>A new version of the app is ready.</span><button type="button" class="btn btn-sm btn-primary" data-up="now">Update now</button><button type="button" class="btn btn-sm btn-ghost" data-up="later">Later</button>';
  bar.querySelector('[data-up=now]').onclick = (e) => { e.currentTarget.disabled = true; switchNow({ now: true }); };
  bar.querySelector('[data-up=later]').onclick = () => bar.remove();
  document.body.appendChild(bar);
}

// Ask the server for a newer version. Resolves true if one is on its way.
export async function checkForUpdate() {
  if (!reg) return false;
  try {
    await reg.update();
  } catch { return false; }
  lookAgain();
  return !!(reg.installing || reg.waiting) || waitingUpdate;
}

// "29.10" is newer than "29.9": compare the numbers on each side of the dot.
const parts = (v) => v.split('.').map(Number);
const newerFirst = (a, b) => { const [a1, a2 = 0] = parts(a); const [b1, b2 = 0] = parts(b); return b1 - a1 || b2 - a2; };

// The version this device is running: asked of the running service worker (a
// newer one may already be downloaded and waiting), else the newest cache.
function runningVersion() {
  const c = navigator.serviceWorker?.controller;
  if (!c) return Promise.resolve(null);
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    const t = setTimeout(() => resolve(null), 1500);
    ch.port1.onmessage = (e) => { clearTimeout(t); resolve(e.data); };
    c.postMessage({ type: 'version' }, [ch.port2]);
  });
}
export async function appVersion() {
  const m = /^sb-v(\d+(?:\.\d+)?)$/.exec((await runningVersion().catch(() => null)) || '');
  if (m) return `Version ${m[1]}`;
  try {
    const keys = await caches.keys();
    const v = keys.map((k) => /^sb-v(\d+(?:\.\d+)?)$/.exec(k)).filter(Boolean).map((x) => x[1]).sort(newerFirst)[0];
    if (v) return `Version ${v}`;
  } catch { /* no caches here */ }
  try {
    const t = await (await fetch('sw.js', { cache: 'no-store' })).text();
    const x = /VERSION = 'sb-v(\d+(?:\.\d+)?)'/.exec(t);
    if (x) return `Version ${x[1]}`;
  } catch { /* offline */ }
  return 'Version unknown';
}

export const updatePending = () => waitingUpdate;
