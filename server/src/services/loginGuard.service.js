import crypto from 'node:crypto';
import { store } from '../lib/store.js';
import { HttpError } from '../utils/httpError.js';

// Brute-force protection for app-password guessing. Failures are counted per account AND per IP address:
// 5 wrong attempts in 15 minutes locks that account / address for 15 minutes.
// Counters live in the shared store, so the lock holds even when requests reach different serverless machines.
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const TTL_SEC = (WINDOW_MS + LOCK_MS) / 1000;

const hash = (v) => crypto.createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex').slice(0, 32);
const emailKey = (email) => `guard:email:${hash(email)}`;
const ipKey = (ip) => `guard:ip:${hash(ip)}`;
const keys = (email, ip) => [emailKey(email), ipKey(ip)];

export async function assertNotLocked(email, ip, now = Date.now()) {
  for (const k of keys(email, ip)) {
    const r = await store.get(k);
    if (r && r.lockedUntil > now) {
      const mins = Math.max(1, Math.ceil((r.lockedUntil - now) / 60000));
      throw new HttpError(429, `Too many failed login attempts. Please wait ${mins} minute${mins === 1 ? '' : 's'} and try again.`);
    }
  }
}

export async function recordFailure(email, ip, now = Date.now()) {
  for (const k of keys(email, ip)) {
    let r = await store.get(k);
    if (!r || now - r.first > WINDOW_MS) r = { fails: 0, first: now, lockedUntil: 0 };
    r.fails += 1;
    if (r.fails >= MAX_FAILS) r.lockedUntil = now + LOCK_MS;
    await store.set(k, r, TTL_SEC);
  }
}

export async function recordSuccess(email) {
  // only the account counter is cleared: a success on one account must not reset guessing against others from that IP
  await store.del(emailKey(email));
}
