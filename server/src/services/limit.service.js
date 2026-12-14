import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/index.js';

// Rolling 24-hour sending counter per account (this is how Gmail counts its quota too).
// Stored in data/usage.json as { "<email>": { events: [{t, n}], dailyLimit } }.
const DAY_MS = 24 * 60 * 60 * 1000;

let file = null;
let store = {};
let timer = null;
let dirty = false;
let writing = Promise.resolve();

export async function initLimitStore(dir = config.dataDir) {
  await fs.mkdir(dir, { recursive: true });
  file = path.join(dir, 'usage.json');
  try {
    store = JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    store = {};
  }
}

const key = (email) => String(email).trim().toLowerCase();

function rec(email) {
  const k = key(email);
  if (!store[k]) store[k] = { events: [], dailyLimit: null };
  return store[k];
}

export function getUsage(email, limit, now = Date.now()) {
  const r = rec(email);
  r.events = r.events.filter((e) => e.t > now - DAY_MS);
  const used = r.events.reduce((sum, e) => sum + e.n, 0);
  return {
    limit,
    used,
    remaining: Math.max(0, limit - used),
    resetsAt: r.events.length ? r.events[0].t + DAY_MS : null, // when the oldest counted email expires
  };
}

export function recordSent(email, n = 1, now = Date.now()) {
  const r = rec(email);
  const last = r.events[r.events.length - 1];
  if (last && now - last.t < 60 * 1000) last.n += n;
  else r.events.push({ t: now, n });
  schedule();
}

export function getStoredLimit(email) {
  return store[key(email)]?.dailyLimit ?? null;
}

export function setStoredLimit(email, limit) {
  rec(email).dailyLimit = limit;
  schedule();
}

function schedule() {
  dirty = true;
  if (timer || !file) return;
  timer = setTimeout(() => {
    timer = null;
    flushLimitStore().catch(() => {});
  }, 300);
}

export function flushLimitStore() {
  if (!file || !dirty) return writing;
  dirty = false;
  const data = JSON.stringify(store);
  const target = file;
  writing = writing
    .then(async () => {
      const tmp = `${target}.tmp`;
      await fs.writeFile(tmp, data);
      await fs.rename(tmp, target);
    })
    .catch((e) => console.error('Could not save usage counters:', e.message));
  return writing;
}
