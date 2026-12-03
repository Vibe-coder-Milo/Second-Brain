// Encryption. Everything stored or synced is AES-256-GCM encrypted with a random
// data key. The data key is itself encrypted ("wrapped") with a key derived from
// your passphrase (PBKDF2-SHA256), so the passphrase never leaves the device and
// changing it doesn't require re-encrypting every note.

import { bytesToB64, b64ToBytes, utf8, fromUtf8 } from './util.js';

export const KDF_ITERATIONS = 600000;
const subtle = crypto.subtle;

export const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));

async function deriveKek(passphrase, salt, iterations) {
  const base = await subtle.importKey('raw', utf8(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

const importDataKey = (raw) => subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

async function wrapRaw(raw, passphrase) {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const kek = await deriveKek(passphrase, salt, KDF_ITERATIONS);
  const ct = await subtle.encrypt({ name: 'AES-GCM', iv }, kek, raw);
  return { kdf: 'PBKDF2-SHA256', iterations: KDF_ITERATIONS, salt: bytesToB64(salt), iv: bytesToB64(iv), ct: bytesToB64(ct) };
}

async function unwrapRaw(wrapped, passphrase) {
  // The work factor comes from the lock file, which travels through GitHub:
  // refuse one weaker than the app has ever used, or absurdly slow.
  const it = Number(wrapped?.iterations);
  if (!(it >= KDF_ITERATIONS && it <= 10 * KDF_ITERATIONS)) {
    const e = new Error('That passphrase doesn’t match.');
    e.code = 'WRONG_PASSPHRASE';
    throw e;
  }
  const kek = await deriveKek(passphrase, b64ToBytes(wrapped.salt), it);
  try {
    return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(wrapped.iv) }, kek, b64ToBytes(wrapped.ct)));
  } catch {
    const e = new Error('That passphrase doesn’t match.');
    e.code = 'WRONG_PASSPHRASE';
    throw e;
  }
}

// Make a brand-new data key protected by `passphrase`.
export async function newWrappedKey(passphrase) {
  const raw = randomBytes(32);
  const wrapped = await wrapRaw(raw, passphrase);
  const key = await importDataKey(raw);
  raw.fill(0);
  return { wrapped, key };
}

export async function unwrapKey(wrapped, passphrase) {
  const raw = await unwrapRaw(wrapped, passphrase);
  const key = await importDataKey(raw);
  raw.fill(0);
  return key;
}

// ---- Unlock with Touch ID / Face ID ------------------------------------------
// The same data key can also be locked with a secret from a passkey on this
// device (WebAuthn's PRF extension: the passkey only gives the secret after
// your fingerprint, face or device passcode). That copy stays on this device.

async function deviceKek(secret, salt) {
  const base = await subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: utf8('second-brain device unlock v1') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const DEVICE_AAD = utf8('second-brain device unlock');

// Check the passphrase, then hold the data key just long enough to lock it
// with the passkey's secret. Call discard() when done either way.
export async function openForDevice(wrapped, passphrase) {
  let raw = await unwrapRaw(wrapped, passphrase);
  return {
    async seal(secret) {
      if (!raw) throw new Error('Start again.');
      const salt = randomBytes(16);
      const iv = randomBytes(12);
      const kek = await deviceKek(secret, salt);
      secret.fill(0);
      const ct = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: DEVICE_AAD }, kek, raw);
      return { v: 1, salt: bytesToB64(salt), iv: bytesToB64(iv), ct: bytesToB64(ct) };
    },
    discard() { raw?.fill(0); raw = null; },
  };
}

export async function unwrapKeyFromDevice(blob, secret) {
  const kek = await deviceKek(secret, b64ToBytes(blob.salt));
  secret.fill(0);
  let raw;
  try {
    raw = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(blob.iv), additionalData: DEVICE_AAD }, kek, b64ToBytes(blob.ct)));
  } catch {
    const e = new Error('That didn’t match. Use your passphrase.');
    e.code = 'DEVICE_KEY_MISMATCH';
    throw e;
  }
  const key = await importDataKey(raw);
  raw.fill(0);
  return key;
}

// ---- Recovery code ------------------------------------------------------------
// A second way in if the passphrase is forgotten: 128 random bits written as
// 26 letters and digits in groups of four (no 0/O or 1/I/L mix-ups). It locks
// another copy of the same data key, like a passphrase does, and is shown once
// for the owner to write down or print. Typing tolerates case, spaces and dashes.
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base 32
export function newRecoveryCode() {
  const bytes = randomBytes(17);
  let bits = 0; let acc = 0; let out = '';
  for (const b of bytes) {
    acc = (acc << 8) | b; bits += 8;
    while (bits >= 5 && out.length < 26) { bits -= 5; out += CODE_ALPHABET[(acc >> bits) & 31]; }
  }
  bytes.fill(0);
  return out.match(/.{1,4}/g).join('-');
}
export const normRecoveryCode = (code) => String(code || '').toUpperCase().replace(/[\s-]+/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

// Re-protect the same data key with a new passphrase.
export async function rewrapKey(wrapped, oldPass, newPass) {
  const raw = await unwrapRaw(wrapped, oldPass);
  const next = await wrapRaw(raw, newPass);
  raw.fill(0);
  return next;
}

// Records are bound to their id (additional authenticated data), so an encrypted
// note can't be swapped into another note's slot.
export async function encryptJSON(key, kid, id, obj) {
  const iv = randomBytes(12);
  const ct = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8(id) }, key, utf8(JSON.stringify(obj)));
  return { v: 1, k: kid, iv: bytesToB64(iv), ct: bytesToB64(ct) };
}

export async function decryptJSON(key, id, env) {
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(env.iv), additionalData: utf8(id) }, key, b64ToBytes(env.ct));
  return JSON.parse(fromUtf8(pt));
}

// Binary payloads are stored as iv (12 bytes) followed by ciphertext.
export async function encryptBytes(key, id, bytes) {
  const iv = randomBytes(12);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8(id) }, key, bytes));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv, 0);
  out.set(ct, 12);
  return out;
}

export async function decryptBytes(key, id, packed) {
  const data = packed instanceof Uint8Array ? packed : new Uint8Array(packed);
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(0, 12), additionalData: utf8(id) }, key, data.subarray(12));
  return new Uint8Array(pt);
}

// New passphrases (making a vault, changing it, sealed notes): at least 14
// characters, or four or more words (since 3 Dec 2026; 10 characters were
// enough before). The encrypted copy sits on GitHub, so a short passphrase is
// the weak spot. Passphrases already in use keep working.
export function passphraseStrength(p) {
  const s = String(p || '');
  const words = s.trim().split(/\s+/).filter((w) => w.length >= 2).length;
  if (s.length < 14 && !(words >= 4 && s.length >= 12)) return { ok: false, msg: 'Use at least 14 characters, or four or more words. Four random words works well.' };
  if (s.length < 20 && words < 4) return { ok: true, msg: 'Okay. Longer is stronger: try adding another word.' };
  return { ok: true, msg: 'Strong.' };
}
