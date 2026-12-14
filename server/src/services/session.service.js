import crypto from 'node:crypto';
import { config } from '../config/index.js';

// Login sessions live in server memory only. The app password is verified once and then only held inside the
// SMTP transporter; it is never stored in the session object, written to disk or logged.
const sessions = new Map();

/** Creates a session and returns it together with the ids of older sessions of the same account (one login per account). */
export function createSession({ email, provider, smtp, dailyLimit, transporter }) {
  const replaced = [];
  for (const [sid, s] of sessions) {
    if (s.email === email) {
      replaced.push(sid);
      destroySession(sid);
    }
  }
  const sid = crypto.randomUUID();
  const now = Date.now();
  const session = { sid, email, provider, smtp, dailyLimit, transporter, createdAt: now, lastSeen: now, expiresAt: now + config.sessionTtlMs };
  sessions.set(sid, session);
  return { session, replaced };
}

export function getSession(sid, now = Date.now()) {
  const s = sessions.get(sid);
  if (!s) return null;
  if (s.expiresAt < now || now - s.lastSeen > config.sessionIdleMs) {
    destroySession(sid);
    return null;
  }
  s.lastSeen = now;
  return s;
}

/** Long send jobs call this so a running campaign never loses its session to the idle timeout. */
export function touchSession(sid) {
  const s = sessions.get(sid);
  if (s) s.lastSeen = Date.now();
}

export function destroySession(sid) {
  const s = sessions.get(sid);
  if (s?.transporter) {
    try {
      s.transporter.close();
    } catch {
      /* ignore */
    }
  }
  sessions.delete(sid);
}

setInterval(() => {
  const now = Date.now();
  for (const [sid, s] of sessions) if (s.expiresAt < now || now - s.lastSeen > config.sessionIdleMs) destroySession(sid);
}, 5 * 60 * 1000).unref();
