import { HttpError } from '../utils/httpError.js';

// Brute-force protection for app-password guessing. Failures are counted per account AND per IP address:
// 5 wrong attempts in 15 minutes locks that account / address for 15 minutes.
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const MAX_KEYS = 20000;

const records = new Map(); // key -> { fails, first, lockedUntil }

const keys = (email, ip) => [`email:${String(email).toLowerCase()}`, `ip:${ip}`];

export function assertNotLocked(email, ip, now = Date.now()) {
  for (const k of keys(email, ip)) {
    const r = records.get(k);
    if (r && r.lockedUntil > now) {
      const mins = Math.max(1, Math.ceil((r.lockedUntil - now) / 60000));
      throw new HttpError(429, `Too many failed login attempts. Please wait ${mins} minute${mins === 1 ? '' : 's'} and try again.`);
    }
  }
}

export function recordFailure(email, ip, now = Date.now()) {
  if (records.size > MAX_KEYS) prune(now, true);
  for (const k of keys(email, ip)) {
    let r = records.get(k);
    if (!r || now - r.first > WINDOW_MS) r = { fails: 0, first: now, lockedUntil: 0 };
    r.fails += 1;
    if (r.fails >= MAX_FAILS) r.lockedUntil = now + LOCK_MS;
    records.set(k, r);
  }
}

export function recordSuccess(email, ip) {
  records.delete(`email:${String(email).toLowerCase()}`);
  // the IP counter is intentionally kept: a success on one account must not reset guessing against others
  void ip;
}

function prune(now = Date.now(), force = false) {
  for (const [k, r] of records) if (r.lockedUntil < now && now - r.first > WINDOW_MS) records.delete(k);
  if (force && records.size > MAX_KEYS) records.clear();
}

export const _resetForTests = () => records.clear();
setInterval(() => prune(), 10 * 60 * 1000).unref();
