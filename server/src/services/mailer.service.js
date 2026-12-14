import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { HttpError } from '../utils/httpError.js';
import { config } from '../config/index.js';

export function buildTransport({ host, port, secure, user, pass, servername }) {
  return nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    auth: { user, pass },
    // certificate is checked against the real host name even when we connect to a pre-resolved IP
    tls: { minVersion: 'TLSv1.2', ...(servername ? { servername } : {}) },
    // message content can never make nodemailer read local files or fetch URLs
    disableFileAccess: true,
    disableUrlAccess: true,
    pool: true,
    maxConnections: 1,
    maxMessages: Infinity,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 40000,
  });
}

export async function verifyCredentials(cfg, providerHelp = '') {
  const transporter = buildTransport(cfg);
  try {
    await transporter.verify();
    return transporter;
  } catch (err) {
    transporter.close();
    throw friendlyError(err, providerHelp);
  }
}

export function friendlyError(err, providerHelp = '') {
  const code = err?.code;
  if (code === 'EAUTH' || err?.responseCode === 535) {
    return new HttpError(
      401,
      `Login failed. Check the email and use an App Password, not your normal password. ${providerHelp}`.trim(),
    );
  }
  if (['ECONNECTION', 'ESOCKET', 'ETIMEDOUT', 'ENOTFOUND', 'EDNS', 'ECONNREFUSED'].includes(code)) {
    return new HttpError(502, 'Could not reach the mail server. Check your internet connection and the SMTP host/port.');
  }
  return new HttpError(400, `Could not sign in: ${err?.message || 'unknown error'}`);
}

// Quota / rate-limit style rejections: sending more will only make things worse, so jobs stop.
export function isQuotaError(err) {
  const text = `${err?.response || ''} ${err?.message || ''}`;
  return [550, 552, 554, 421, 450, 451, 454].includes(err?.responseCode) && /(quota|limit|too many|exceeded|rate|blocked|suspend)/i.test(text);
}

// Images uploaded through the editor are referenced as /uploads/<file>. Recipients cannot open
// your localhost, so those images are embedded as inline (CID) attachments at send time.
export function inlineLocalImages(html) {
  const attachments = [];
  const seen = new Map();
  const out = html.replace(/src="(?:https?:\/\/[^"/]+)?\/uploads\/([A-Za-z0-9._-]+)"/g, (whole, name) => {
    const full = path.join(config.uploadsDir, name);
    if (!fs.existsSync(full)) return whole;
    if (!seen.has(name)) {
      const cid = `${name}@bulkmailer`;
      seen.set(name, cid);
      attachments.push({ filename: name, content: fs.readFileSync(full), cid, contentDisposition: 'inline' });
    }
    return `src="cid:${seen.get(name)}"`;
  });
  return { html: out, attachments };
}

export function sendMail(transporter, message) {
  return transporter.sendMail(message);
}
