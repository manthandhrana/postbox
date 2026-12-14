import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config/index.js';
import { PROVIDERS, detectProvider, resolveSmtp, publicProviders } from '../config/providers.js';
import { verifyCredentials, friendlyError } from '../services/mailer.service.js';
import { sendConnectionTest } from '../services/testMail.service.js';
import { createSession, destroySession } from '../services/session.service.js';
import { cancelJobsFor } from '../services/job.service.js';
import { getUsage, getStoredLimit, setStoredLimit, recordSent } from '../services/limit.service.js';
import { recordDaily } from '../services/stats.service.js';
import { assertNotLocked, recordFailure, recordSuccess } from '../services/loginGuard.service.js';
import { resolveSafeSmtp } from '../utils/netGuard.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';

const emailField = z.string().trim().email('Enter a valid email address').max(254);

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Enter your app password').max(200),
  provider: z.enum(['gmail', 'workspace', 'outlook', 'yahoo', 'custom']).optional(),
  host: z.string().trim().max(200).optional(),
  port: z.coerce.number().int().min(1).max(65535).optional(),
  secure: z.boolean().optional(),
  dailyLimit: z.coerce.number().int().min(1).max(config.maxDailyLimit).optional(),
  testTo: emailField.optional().or(z.literal('').transform(() => undefined)),
});

export const limitSchema = z.object({
  dailyLimit: z.coerce.number().int('Use a whole number').min(1, 'Minimum is 1').max(config.maxDailyLimit, `Maximum is ${config.maxDailyLimit}`),
});

export const testEmailSchema = z.object({ to: emailField });

function publicUser(session) {
  return {
    email: session.email,
    provider: session.provider,
    providerLabel: PROVIDERS[session.provider].label,
    providerMax: PROVIDERS[session.provider].providerMax,
    dailyLimit: session.dailyLimit,
  };
}

export const providers = (_req, res) =>
  res.json({ providers: publicProviders(), defaultDailyLimit: config.defaultDailyLimit, maxDailyLimit: config.maxDailyLimit });

export const login = asyncHandler(async (req, res) => {
  const { password, host, port, secure, dailyLimit, testTo } = req.body;
  const email = req.body.email.toLowerCase();
  const ip = req.ip;
  assertNotLocked(email, ip);

  const providerId = req.body.provider || detectProvider(email);
  if (!providerId) throw new HttpError(400, 'Choose your email provider (it could not be detected from the address).');

  const smtp = resolveSmtp(providerId, { host, port, secure });
  if (!smtp) throw new HttpError(400, 'Enter the SMTP host for your custom provider.');

  const preset = PROVIDERS[providerId];
  let target = { ...smtp };
  if (smtp.custom) {
    // custom hosts are user controlled: block internal addresses and pin the connection to the resolved public IP
    const safe = await resolveSafeSmtp(smtp.host, smtp.port, { allowPrivate: config.allowPrivateSmtp });
    target = { ...smtp, host: safe.address, servername: safe.servername };
  }
  // Google shows app passwords as "abcd efgh ijkl mnop" - remove the spaces.
  const pass = preset.googleStyle ? password.replace(/\s+/g, '') : password;

  let transporter;
  try {
    transporter = await verifyCredentials({ ...target, user: email, pass }, preset.help);
  } catch (err) {
    if (err?.status === 401) recordFailure(email, ip); // only wrong credentials count towards the lockout
    throw err;
  }
  recordSuccess(email, ip);

  if (dailyLimit) setStoredLimit(email, dailyLimit);
  const limit = Math.min(dailyLimit ?? getStoredLimit(email) ?? preset.dailyLimit, config.maxDailyLimit);

  const { session, replaced } = createSession({ email, provider: providerId, smtp: target, dailyLimit: limit, transporter });
  replaced.forEach(cancelJobsFor);
  const token = jwt.sign({ sid: session.sid }, config.jwtSecret, { algorithm: 'HS256', expiresIn: Math.floor(config.sessionTtlMs / 1000) });

  let test = null;
  if (testTo) test = await runConnectionTest(session, testTo);
  res.json({ token, user: publicUser(session), usage: getUsage(email, limit), test });
});

async function runConnectionTest(session, to) {
  if (getUsage(session.email, session.dailyLimit).remaining < 1) return { ok: false, to, message: 'Daily limit reached, test email skipped.' };
  try {
    await sendConnectionTest(session.transporter, { from: session.email, to, providerLabel: PROVIDERS[session.provider].label });
    recordSent(session.email, 1);
    recordDaily(session.email, 1);
    return { ok: true, to };
  } catch (err) {
    return { ok: false, to, message: `Logged in, but the test email could not be sent: ${String(err?.response || err?.message || 'unknown error').slice(0, 200)}` };
  }
}

export const me = (req, res) => {
  const s = req.mailSession;
  res.json({ user: publicUser(s), usage: getUsage(s.email, s.dailyLimit) });
};

// "Is my app password still working?" - opens a fresh SMTP connection and logs in, without sending anything.
export const verify = asyncHandler(async (req, res) => {
  const s = req.mailSession;
  const started = Date.now();
  try {
    await s.transporter.verify();
  } catch (err) {
    const e = friendlyError(err, PROVIDERS[s.provider].help);
    throw new HttpError(e.status, e.message);
  }
  res.json({ ok: true, ms: Date.now() - started, email: s.email, provider: PROVIDERS[s.provider].label });
});

// Sends a real test email to any address, proving the account can send.
export const testEmail = asyncHandler(async (req, res) => {
  const s = req.mailSession;
  const r = await runConnectionTest(s, req.body.to);
  if (!r.ok) throw new HttpError(502, r.message);
  res.json({ ok: true, to: r.to, usage: getUsage(s.email, s.dailyLimit) });
});

export const logout = (req, res) => {
  cancelJobsFor(req.mailSession.sid);
  destroySession(req.mailSession.sid);
  res.json({ ok: true });
};

export const updateLimit = (req, res) => {
  const s = req.mailSession;
  s.dailyLimit = req.body.dailyLimit;
  setStoredLimit(s.email, s.dailyLimit);
  res.json({ user: publicUser(s), usage: getUsage(s.email, s.dailyLimit) });
};
