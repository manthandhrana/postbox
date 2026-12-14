import fs from 'node:fs';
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
const int = (v, d) => (Number.isFinite(Number(v)) && v !== undefined && v !== '' ? Number(v) : d);

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProd) throw new Error('JWT_SECRET is required when NODE_ENV=production');
  jwtSecret = crypto.randomBytes(32).toString('hex'); // dev only: sessions die on restart anyway
}

const dataDir = path.resolve(root, process.env.DATA_DIR || 'data');

export const config = {
  isProd,
  port: int(process.env.PORT, 5000),
  // Browsers send the Origin without a trailing slash, so "https://x.vercel.app/" is accepted as "https://x.vercel.app".
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  clientDist: path.resolve(root, '../client/dist'),
  trustProxy: process.env.TRUST_PROXY === '1',
  jwtSecret,
  sessionTtlMs: int(process.env.SESSION_TTL_HOURS, 12) * 3600 * 1000,
  rootDir: root,
  dataDir,
  uploadsDir: path.join(dataDir, 'uploads'),
  templatesDir: path.join(root, 'templates'),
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
  statsFile: path.join(dataDir, 'stats.json'),
};
