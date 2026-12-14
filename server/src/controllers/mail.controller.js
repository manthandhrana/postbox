import { z } from 'zod';
import { config } from '../config/index.js';
import { renderEmail, fillVars } from '../lib/renderEmail.js';
import { docSchema } from '../services/template.service.js';
import { usageFor, recordSent } from '../services/limit.service.js';
import { recordDaily, addCampaign } from '../services/stats.service.js';
import { sendBatch, MAX_BATCH } from '../services/send.service.js';
import { inlineLocalImages, sendMail } from '../services/mailer.service.js';
import { htmlToText, oneLine } from '../utils/text.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';

const emailField = z.string().trim().email().max(254);
const count = z.coerce.number().int().min(0).max(config.maxRecipients);

// One batch of a bulk send. The browser splits the list and calls this repeatedly (see send.service.js).
export const batchSchema = z.object({
  doc: docSchema,
  subject: z.string().trim().min(1, 'Write a subject line').max(200),
  fromName: z.string().trim().max(100).default(''),
  replyTo: emailField.optional().or(z.literal('').transform(() => undefined)),
  recipients: z
    .array(z.object({ email: emailField, vars: z.record(z.string(), z.string().max(500)).default({}) }))
    .min(1, 'Add at least one recipient')
    .max(MAX_BATCH, `At most ${MAX_BATCH} recipients per batch`),
  delayMs: z.coerce.number().int().min(0).max(10000).default(config.defaultDelayMs),
  failStreak: z.coerce.number().int().min(0).max(1000).default(0),
});

export const testSchema = z.object({
  doc: docSchema,
  subject: z.string().trim().min(1, 'Write a subject line').max(200),
  fromName: z.string().trim().max(100).default(''),
  to: emailField.optional(),
});

// Summary of a finished campaign, for the dashboard history. Only numbers and the subject, never recipients.
export const campaignSchema = z.object({
  id: z.string().trim().min(1).max(64),
  subject: z.string().max(200).default(''),
  status: z.enum(['completed', 'cancelled', 'stopped_limit', 'stopped_daily', 'stopped_errors', 'failed']),
  total: count,
  sent: count,
  failed: count,
  skipped: count,
  startedAt: z.coerce.number().int().nonnegative(),
  finishedAt: z.coerce.number().int().nonnegative(),
});

export const usage = asyncHandler(async (req, res) => res.json({ usage: await usageFor(req.mailSession) }));

export const batch = asyncHandler(async (req, res) => {
  res.json(await sendBatch(req.mailSession, req.body));
});

export const saveCampaign = asyncHandler(async (req, res) => {
  await addCampaign(req.mailSession.email, req.body);
  res.status(201).json({ ok: true });
});

export const sendTest = asyncHandler(async (req, res) => {
  const s = req.mailSession;
  const { doc, subject, fromName } = req.body;
  const to = req.body.to || s.email;
  if ((await usageFor(s)).remaining < 1) throw new HttpError(409, 'Daily limit reached.');

  const { html: baseHtml, attachments } = await inlineLocalImages(renderEmail(doc, { title: subject }));
  const vars = { name: 'Test User', email: to, sender: fromName };
  const html = fillVars(baseHtml, vars);
  const transporter = s.openTransport();
  try {
    await sendMail(transporter, {
      from: { name: oneLine(fromName), address: s.email },
      to,
      subject: oneLine(`[Test] ${fillVars(subject, vars, { escape: false })}`),
      html,
      text: htmlToText(html),
      attachments,
    });
  } catch (err) {
    throw new HttpError(502, `Test email failed: ${err?.response || err?.message || 'unknown error'}`);
  } finally {
    transporter.close();
  }
  await recordSent(s.email, 1);
  await recordDaily(s.email, 1);
  res.json({ ok: true, to, usage: await usageFor(s) });
});
