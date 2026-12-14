import { config } from '../config/index.js';
import { PROVIDERS } from '../config/providers.js';
import { store, accountKey } from '../lib/store.js';

// Rolling 24-hour sending counter per account (this is how Gmail counts its quota too).
// Stored as usage:<account> = { events: [{t, n}], dailyLimit }.
const DAY_MS = 24 * 60 * 60 * 1000;

const keyOf = (email) => `usage:${accountKey(email)}`;

async function load(email) {
  const r = await store.get(keyOf(email));
  return { events: Array.isArray(r?.events) ? r.events : [], dailyLimit: r?.dailyLimit ?? null };
}

function summarize(r, limit, now) {
  const events = r.events.filter((e) => e.t > now - DAY_MS);
  const used = events.reduce((sum, e) => sum + e.n, 0);
  return {
    limit,
    used,
    remaining: Math.max(0, limit - used),
    resetsAt: events.length ? events[0].t + DAY_MS : null, // when the oldest counted email expires
  };
}

export async function getUsage(email, limit, now = Date.now()) {
  return summarize(await load(email), limit, now);
}

/** Usage of a logged-in account, using its saved daily limit (or the provider's starting value). */
export async function usageFor(session, now = Date.now()) {
  const r = await load(session.email);
  const fallback = PROVIDERS[session.provider]?.dailyLimit ?? config.defaultDailyLimit;
  return summarize(r, Math.min(r.dailyLimit ?? fallback, config.maxDailyLimit), now);
}

export async function recordSent(email, n = 1, now = Date.now()) {
  const r = await load(email);
  r.events = r.events.filter((e) => e.t > now - DAY_MS);
  const last = r.events[r.events.length - 1];
  if (last && now - last.t < 60 * 1000) last.n += n;
  else r.events.push({ t: now, n });
  await store.set(keyOf(email), r);
}

export async function getStoredLimit(email) {
  return (await load(email)).dailyLimit;
}

export async function setStoredLimit(email, limit) {
  const r = await load(email);
  r.dailyLimit = limit;
  await store.set(keyOf(email), r);
}
