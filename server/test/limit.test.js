import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createFileStore, setStore } from '../src/lib/store.js';
import { getUsage, recordSent, setStoredLimit, getStoredLimit, usageFor } from '../src/services/limit.service.js';

const HOUR = 3600 * 1000;
const tempStore = async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bm-limit-'));
  setStore(createFileStore(dir));
  return dir;
};

test('rolling 24h window frees up quota when old sends expire', async () => {
  await tempStore();
  const t0 = Date.parse('2026-11-07T10:00:00Z');

  assert.deepEqual(await getUsage('a@x.com', 100, t0), { limit: 100, used: 0, remaining: 100, resetsAt: null });

  await recordSent('a@x.com', 60, t0);
  await recordSent('A@x.com', 30, t0 + 5 * HOUR); // same account, different case, later in the day
  let u = await getUsage('a@x.com', 100, t0 + 6 * HOUR);
  assert.equal(u.used, 90);
  assert.equal(u.remaining, 10);
  assert.equal(u.resetsAt, t0 + 24 * HOUR);

  // 24h after the first batch, only the second one still counts
  u = await getUsage('a@x.com', 100, t0 + 25 * HOUR);
  assert.equal(u.used, 30);
  assert.equal(u.remaining, 70);

  // never negative when the limit is lowered below what was used
  assert.equal((await getUsage('a@x.com', 20, t0 + 25 * HOUR)).remaining, 0);

  // other accounts are separate
  assert.equal((await getUsage('b@x.com', 100, t0)).used, 0);
});

test('custom limit and usage are stored, and the email address is not used as a file name', async () => {
  const dir = await tempStore();
  await setStoredLimit('c@x.com', 123);
  await recordSent('c@x.com', 7);

  setStore(createFileStore(dir)); // simulate a restart: a new store reading the same folder
  assert.equal(await getStoredLimit('c@x.com'), 123);
  assert.equal((await getUsage('c@x.com', 123)).used, 7);
  const files = await fs.readdir(path.join(dir, 'store'));
  assert.ok(files.length > 0);
  assert.ok(files.every((f) => !f.includes('x.com')));
});

test('a session uses its saved limit, else the provider default, never above the maximum', async () => {
  await tempStore();
  assert.equal((await usageFor({ email: 'd@x.com', provider: 'gmail' })).limit, 100);
  await setStoredLimit('d@x.com', 250);
  assert.equal((await usageFor({ email: 'd@x.com', provider: 'gmail' })).limit, 250);
  await setStoredLimit('d@x.com', 999999);
  assert.equal((await usageFor({ email: 'd@x.com', provider: 'gmail' })).limit, 2000);
});
