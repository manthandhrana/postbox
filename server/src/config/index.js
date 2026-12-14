import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

// Load server/.env without any extra dependency (Node >= 20.12).
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envFile);
}

const isProd = process.env.NODE_ENV === 'production';
// Vercel sets VERCEL=1. There every request can run on a different short-lived machine, so nothing may live in memory.
const isVercel = Boolean(process.env.VERCEL);
const int = (v, d) => (Number.isFinite(Number(v)) && v !== undefined && v !== '' ? Number(v) : d);

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProd || isVercel) throw new Error('JWT_SECRET is required in production. Set it in the environment variables.');
  jwtSecret = crypto.randomBytes(32).toString('hex'); // dev only: logins end when the server restarts
}

// Vercel's disk is read-only except /tmp, which is wiped often. Lasting storage there comes from Upstash Redis.
const dataDir = process.env.DATA_DIR
  ? path.resolve(root, process.env.DATA_DIR)
  : isVercel
    ? path.join(os.tmpdir(), 'postbox-data')
    : path.resolve(root, 'data');

export const config = {
  isProd,
  isVercel,
  port: int(process.env.PORT, 5000),
  // Browsers send the Origin without a trailing slash, so "https://x.vercel.app/" is accepted as "https://x.vercel.app".
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  clientDist: path.resolve(root, '../client/dist'),
  // Vercel and Render put a proxy in front of the app; the real client address is in X-Forwarded-For.
  trustProxy: process.env.TRUST_PROXY === '1' || isVercel,
  jwtSecret,
  sessionTtlMs: int(process.env.SESSION_TTL_HOURS, 12) * 3600 * 1000,
  rootDir: root,
  dataDir,
  templatesDir: path.join(root, 'templates'),
  // Upstash Redis over HTTPS. The Vercel Marketplace integration sets the KV_* names, Upstash itself the UPSTASH_* names.
  redisUrl: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '',
  redisToken: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '',
  maxRecipients: int(process.env.MAX_RECIPIENTS_PER_SEND, 5000),
  maxParseRows: 50000,
  maxUploadMb: int(process.env.MAX_UPLOAD_MB, 5),
  defaultDelayMs: int(process.env.DEFAULT_DELAY_MS, 2000),
  // Sending limits: new accounts start at 100 emails per rolling 24 hours; the user can raise it up to maxDailyLimit.
  defaultDailyLimit: int(process.env.DEFAULT_DAILY_LIMIT, 100),
  maxDailyLimit: int(process.env.MAX_DAILY_LIMIT, 2000),
  // Security
  sessionIdleMs: int(process.env.SESSION_IDLE_MINUTES, 60) * 60 * 1000,
  allowPrivateSmtp: process.env.ALLOW_PRIVATE_SMTP === '1', // only for self-hosted/internal SMTP relays
};
