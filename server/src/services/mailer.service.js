import nodemailer from 'nodemailer';
import { HttpError } from '../utils/httpError.js';
import { store } from '../lib/store.js';
import { UPLOAD_NAME_RE, uploadKey } from '../utils/uploads.js';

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

// Images uploaded through the editor are referenced as /uploads/<file> (or https://<api-host>/uploads/<file>).
// They are embedded as inline (CID) attachments at send time, so recipients see them without loading anything.
const UPLOAD_SRC_RE = /src="(?:https?:\/\/[^"/]+)?\/uploads\/([A-Za-z0-9._-]+)"/g;

export async function inlineLocalImages(html) {
  const names = [...new Set([...html.matchAll(UPLOAD_SRC_RE)].map((m) => m[1]))].filter((n) => UPLOAD_NAME_RE.test(n));
  const found = new Map();
  for (const name of names) {
    const content = await store.getBytes(uploadKey(name));
    if (content) found.set(name, content);
  }
  const cidOf = (name) => `${name}@bulkmailer`;
  const out = html.replace(UPLOAD_SRC_RE, (whole, name) => (found.has(name) ? `src="cid:${cidOf(name)}"` : whole));
  const attachments = [...found].map(([name, content]) => ({ filename: name, content, cid: cidOf(name), contentDisposition: 'inline' }));
  return { html: out, attachments };
}

export function sendMail(transporter, message) {
  return transporter.sendMail(message);
}
