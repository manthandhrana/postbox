import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config/index.js';

// One small key-value store for everything the API keeps between requests: usage counters, dashboard stats,
// saved templates, uploaded images, login session records and login lockouts.
//   - Upstash Redis (over HTTPS) when its URL and token are set. Required on Vercel, where nothing else lasts.
//   - JSON files under DATA_DIR otherwise (local development, Render, any normal server).
// No app password is ever stored here.

/** Stable, non-reversible id for an account, so stored keys and file names never contain the email address. */
export const accountKey = (email) =>
  crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex').slice(0, 32);

export function createRedisStore({ url, token, timeoutMs = 10000 }) {
  const endpoint = url.replace(/\/+$/, '');
  async function cmd(args) {
    let res;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw storageError(`Storage is not reachable (${err.name === 'TimeoutError' ? 'timeout' : err.message}).`);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw storageError(`Storage error: ${data.error || `HTTP ${res.status}`}`);
    return data.result;
  }
  const ex = (ttlSec) => (ttlSec ? ['EX', String(Math.max(1, Math.ceil(ttlSec)))] : []);
  return {
    kind: 'redis',
    persistent: true,
    async get(key) {
      const v = await cmd(['GET', key]);
      return v == null ? null : JSON.parse(v);
    },
    async set(key, value, ttlSec) {
      await cmd(['SET', key, JSON.stringify(value), ...ex(ttlSec)]);
    },
    async del(key) {
      await cmd(['DEL', key]);
    },
    async getBytes(key) {
      const v = await cmd(['GET', key]);
      return v == null ? null : Buffer.from(v, 'base64');
    },
    async setBytes(key, buf) {
      await cmd(['SET', key, Buffer.from(buf).toString('base64')]);
    },
  };
}

export function createFileStore(dir, { persistent = true } = {}) {
  const safe = (key) => key.replace(/[^a-zA-Z0-9.-]/g, '_');
  const jsonFile = (key) => path.join(dir, 'store', `${safe(key)}.json`);
  const bytesFile = (key) => path.join(dir, 'files', safe(key));

  // Write to a temporary file and rename it, so a crash never leaves half a file behind.
  async function writeAtomic(file, data) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tmp, data);
    await fs.rename(tmp, file);
  }
  async function remove(file) {
    await fs.rm(file, { force: true });
  }

  return {
    kind: 'file',
    persistent,
    async get(key) {
      let rec;
      try {
        rec = JSON.parse(await fs.readFile(jsonFile(key), 'utf8'));
      } catch {
        return null;
      }
      if (rec.exp && rec.exp < Date.now()) {
        await remove(jsonFile(key));
        return null;
      }
      return rec.v ?? null;
    },
    async set(key, value, ttlSec) {
      await writeAtomic(jsonFile(key), JSON.stringify({ v: value, exp: ttlSec ? Date.now() + ttlSec * 1000 : 0 }));
    },
    async del(key) {
      await remove(jsonFile(key));
    },
    async getBytes(key) {
      try {
        return await fs.readFile(bytesFile(key));
      } catch {
        return null;
      }
    },
    async setBytes(key, buf) {
      await writeAtomic(bytesFile(key), buf);
    },
  };
}

function storageError(message) {
  const err = new Error(message);
  err.status = 503;
  return err;
}

function defaultStore() {
  if (config.redisUrl && config.redisToken) return createRedisStore({ url: config.redisUrl, token: config.redisToken });
  if (config.isVercel) {
    console.warn(
      'No Upstash Redis configured: usage counters, templates and images are kept in /tmp and will be lost. ' +
        'Add Upstash Redis from the Vercel Marketplace (Storage tab) to keep them.',
    );
  }
  // On Vercel /tmp disappears with the machine, so it must not be trusted for login sessions.
  return createFileStore(config.dataDir, { persistent: !config.isVercel });
}

/** The active store. A live binding: tests swap it with setStore(). */
export let store = defaultStore();

export function setStore(next) {
  store = next;
}
