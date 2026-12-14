import { store, accountKey } from '../lib/store.js';

// Dashboard numbers: emails sent per day and a short history of finished campaigns, per account.
// Stored as stats:<account> (no recipient addresses and no message content are kept here).
const keyOf = (email) => `stats:${accountKey(email)}`;
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

async function load(email) {
  const r = await store.get(keyOf(email));
  return { daily: r?.daily || {}, campaigns: Array.isArray(r?.campaigns) ? r.campaigns : [], total: r?.total || 0 };
}

export async function recordDaily(email, n = 1, now = new Date()) {
  const r = await load(email);
  const d = dayKey(now);
  r.daily[d] = (r.daily[d] || 0) + n;
  r.total += n;
  const days = Object.keys(r.daily).sort();
  for (const old of days.slice(0, Math.max(0, days.length - 90))) delete r.daily[old];
  await store.set(keyOf(email), r);
}

export async function addCampaign(email, c) {
  const r = await load(email);
  const entry = {
    id: String(c.id),
    subject: String(c.subject || '').slice(0, 120),
    status: c.status,
    total: c.total,
    sent: c.sent,
    failed: c.failed,
    skipped: c.skipped,
    startedAt: c.startedAt,
    finishedAt: c.finishedAt,
  };
  r.campaigns = [entry, ...r.campaigns.filter((x) => x.id !== entry.id)].slice(0, 50);
  await store.set(keyOf(email), r);
}

export async function getDashboardStats(email, now = new Date()) {
  const r = await load(email);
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
