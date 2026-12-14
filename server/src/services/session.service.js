import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { store, accountKey } from '../lib/store.js';
import { buildTransport } from './mailer.service.js';

// A login is a signed token (JWT, HS256). Inside it, the SMTP settings and the app password are encrypted with
// AES-256-GCM using a key derived from JWT_SECRET, so the browser holding the token cannot read them.
// The server never writes the password anywhere: it decrypts it for the one request that needs to talk to the
// mail server. That is what lets the API run on serverless hosts, where each request may reach a different machine.
//
// When the store is persistent, a small session record (no password) adds logout, an idle timeout and
// "one login per account": a new login ends the older one.

const KEY = Buffer.from(crypto.hkdfSync('sha256', config.jwtSecret, 'postbox', 'smtp-credentials', 32));
const TOUCH_EVERY_MS = 60 * 1000;

export function encrypt(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
}

export function decrypt(text) {
  const raw = Buffer.from(String(text), 'base64url');
  const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'));
}

const sessionKey = (sid) => `session:${sid}`;
const accountSessionKey = (email) => `account-session:${accountKey(email)}`;

function toSession({ sid, email, provider, smtp, pass }) {
  return {
    sid,
    email,
    provider,
    smtp,
    // The password stays inside this closure: it is not a property, so it cannot end up in a log or a response.
    openTransport: () => buildTransport({ ...smtp, user: email, pass }),
  };
}

/** Starts a login and returns the token for the browser. */
export async function createSession({ email, provider, smtp, pass }) {
  const sid = crypto.randomUUID();
  const ttlSec = Math.floor(config.sessionTtlMs / 1000);
  if (store.persistent) {
    const older = await store.get(accountSessionKey(email));
    if (older) await store.del(sessionKey(older));
    await store.set(sessionKey(sid), { lastSeen: Date.now() }, ttlSec);
    await store.set(accountSessionKey(email), sid, ttlSec);
  }
  const token = jwt.sign({ sid, email, provider, c: encrypt({ smtp, pass }) }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: ttlSec,
  });
  return { token, session: toSession({ sid, email, provider, smtp, pass }) };
}

/** Returns the session for a token, or null when the token is invalid, expired, idle too long or logged out. */
export async function resolveSession(token, now = Date.now()) {
  let payload;
  let secret;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    secret = decrypt(payload.c);
  } catch {
    return null;
  }
  if (store.persistent) {
    const rec = await store.get(sessionKey(payload.sid));
    if (!rec) return null;
    if (now - rec.lastSeen > config.sessionIdleMs) {
      await store.del(sessionKey(payload.sid));
      return null;
    }
    if (now - rec.lastSeen > TOUCH_EVERY_MS) {
      await store.set(sessionKey(payload.sid), { lastSeen: now }, Math.max(1, payload.exp - Math.floor(now / 1000)));
    }
  }
  return toSession({ sid: payload.sid, email: payload.email, provider: payload.provider, ...secret });
}

export async function destroySession(sid) {
  if (store.persistent) await store.del(sessionKey(sid));
}
