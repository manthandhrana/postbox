import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { initLimitStore, getUsage, recordSent, setStoredLimit, getStoredLimit, flushLimitStore } from '../src/services/limit.service.js';

const HOUR = 3600 * 1000;

test('rolling 24h window frees up quota when old sends expire', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bm-limit-'));
  await initLimitStore(dir);
  const t0 = Date.parse('2026-11-07T10:00:00Z');

  assert.deepEqual(getUsage("a@x.com", 100, t0), { limit: 100, used: 0, remaining: 100, resetsAt: null });

  recordSent('a@x.com', 60, t0);
  recordSent('A@x.com', 30, t0 + 5 * HOUR); // same account, different case, later in the day
  let u = getUsage("a@x.com", 100, t0 + 6 * HOUR);
  assert.equal(u.used, 90);
  assert.equal(u.remaining, 10);
  assert.equal(u.resetsAt, t0 + 24 * HOUR);

  // 24h after the first batch, only the second one still counts
  u = getUsage("a@x.com", 100, t0 + 25 * HOUR);
  assert.equal(u.used, 30);
  assert.equal(u.remaining, 70);

  // never negative when the limit is lowered below what was used
  assert.equal(getUsage('a@x.com', 20, t0 + 25 * HOUR).remaining, 0);

  // other accounts are separate
  assert.equal(getUsage('b@x.com', 100, t0).used, 0);
});

test('custom limit and usage survive a restart', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bm-limit-'));
  await initLimitStore(dir);
  setStoredLimit('c@x.com', 123);
  recordSent('c@x.com', 7);
  await flushLimitStore();

  await initLimitStore(dir); // simulate restart: reload from disk
  assert.equal(getStoredLimit('c@x.com'), 123);
  assert.equal(getUsage('c@x.com', 123).used, 7);
  assert.ok((await fs.readFile(path.join(dir, 'usage.json'), 'utf8')).includes('c@x.com'));
});
