import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/index.js';

// Dashboard numbers: emails sent per day and a short history of finished campaigns, per account.
// Stored in data/stats.json (no recipient addresses and no message content are kept here).
let file = null;
let store = {};
let timer = null;
let dirty = false;
let writing = Promise.resolve();

export async function initStats(target = config.statsFile) {
  file = target;
  await fs.mkdir(path.dirname(file), { recursive: true });
  try {
    store = JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    store = {};
  }
}

const key = (email) => String(email).trim().toLowerCase();
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function rec(email) {
  const k = key(email);
  if (!store[k]) store[k] = { daily: {}, campaigns: [], total: 0 };
  return store[k];
}

export function recordDaily(email, n = 1, now = new Date()) {
  const r = rec(email);
  const d = dayKey(now);
  r.daily[d] = (r.daily[d] || 0) + n;
  r.total += n;
  const days = Object.keys(r.daily).sort();
  for (const old of days.slice(0, Math.max(0, days.length - 90))) delete r.daily[old];
  schedule();
}

export function addCampaign(email, c) {
  const r = rec(email);
  r.campaigns.unshift({
    id: String(c.id),
    subject: String(c.subject || '').slice(0, 120),
    status: c.status,
    total: c.total,
    sent: c.sent,
    failed: c.failed,
    skipped: c.skipped,
    startedAt: c.startedAt,
    finishedAt: c.finishedAt,
  });
  r.campaigns = r.campaigns.slice(0, 50);
  schedule();
}

export function getDashboardStats(email, now = new Date()) {
  const r = rec(email);
  const daily = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const k = dayKey(d);
    daily.push({ date: k, sent: r.daily[k] || 0 });
  }
  const last7 = daily.slice(-7).reduce((a, x) => a + x.sent, 0);
  const done = r.campaigns.filter((c) => c.total > 0);
  const sent = done.reduce((a, c) => a + c.sent, 0);
  const attempted = done.reduce((a, c) => a + c.sent + c.failed, 0);
  return {
    totalSent: r.total,
    last7,
    campaignCount: r.campaigns.length,
    successRate: attempted ? Math.round((sent / attempted) * 1000) / 10 : null,
    daily,
    campaigns: r.campaigns.slice(0, 8),
  };
}

function schedule() {
  dirty = true;
  if (timer || !file) return;
  timer = setTimeout(() => {
    timer = null;
    flushStats().catch(() => {});
  }, 300);
}

export function flushStats() {
  if (!file || !dirty) return writing;
  dirty = false;
  const data = JSON.stringify(store);
  const target = file;
  writing = writing
    .then(async () => {
      await fs.writeFile(`${target}.tmp`, data);
      await fs.rename(`${target}.tmp`, target);
    })
    .catch((e) => console.error('Could not save stats:', e.message));
  return writing;
}
