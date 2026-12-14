import { z } from 'zod';
import { config } from '../config/index.js';
import { renderEmail, fillVars } from '../lib/renderEmail.js';
import { docSchema } from '../services/template.service.js';
import { getUsage } from '../services/limit.service.js';
import { createJob, getJob, activeJobFor, cancelJobsFor, summarize, reportCsv } from '../services/job.service.js';
import { inlineLocalImages, sendMail } from '../services/mailer.service.js';
import { recordSent } from '../services/limit.service.js';
import { recordDaily } from '../services/stats.service.js';
import { htmlToText, oneLine } from '../utils/text.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';

const emailField = z.string().trim().email().max(254);

export const sendSchema = z.object({
  doc: docSchema,
  subject: z.string().trim().min(1, 'Write a subject line').max(200),
  fromName: z.string().trim().max(100).default(''),
  replyTo: emailField.optional().or(z.literal('').transform(() => undefined)),
  recipients: z
    .array(z.object({ email: emailField, vars: z.record(z.string(), z.string().max(500)).default({}) }))
    .min(1, 'Add at least one recipient')
    .max(config.maxRecipients, `You can send to at most ${config.maxRecipients} recipients at once`),
  delayMs: z.coerce.number().int().min(0).max(60000).default(config.defaultDelayMs),
  onLimit: z.enum(['block', 'partial']).default('block'),
});

export const testSchema = z.object({
  doc: docSchema,
  subject: z.string().trim().min(1, 'Write a subject line').max(200),
  fromName: z.string().trim().max(100).default(''),
  to: emailField.optional(),
});

const usageOf = (s) => getUsage(s.email, s.dailyLimit);

export const usage = (req, res) => res.json({ usage: usageOf(req.mailSession) });

export const send = asyncHandler(async (req, res) => {
  const s = req.mailSession;
  const { doc, subject, fromName, replyTo, recipients, delayMs, onLimit } = req.body;

  if (activeJobFor(s.sid)) throw new HttpError(409, 'A send is already running. Wait for it to finish or stop it first.');

  const u = usageOf(s);
  let toSend = recipients;
  let skipped = [];
  if (recipients.length > u.remaining) {
    if (onLimit === 'block' || u.remaining === 0) {
      throw new HttpError(
        409,
        u.remaining === 0
          ? `Daily limit reached (${u.used}/${u.limit}). You can send again when older emails leave the 24-hour window.`
          : `You are about to send ${recipients.length} emails but only ${u.remaining} are left in your daily limit (${u.limit}).`,
        { usage: u },
      );
    }
    toSend = recipients.slice(0, u.remaining);
    skipped = recipients.slice(u.remaining);
  }

  const rendered = renderEmail(doc, { title: subject });
  const { html: baseHtml, attachments } = inlineLocalImages(rendered);
  const job = createJob({ session: s, baseHtml, attachments, subject, fromName, replyTo, recipients: toSend, skipped, delayMs });
  res.status(202).json({ job: summarize(job), usage: u });
});

export const sendTest = asyncHandler(async (req, res) => {
  const s = req.mailSession;
  const { doc, subject, fromName } = req.body;
  const to = req.body.to || s.email;
  if (usageOf(s).remaining < 1) throw new HttpError(409, 'Daily limit reached.');

  const { html: baseHtml, attachments } = inlineLocalImages(renderEmail(doc, { title: subject }));
  const vars = { name: 'Test User', email: to, sender: fromName };
  const html = fillVars(baseHtml, vars);
  try {
    await sendMail(s.transporter, {
      from: { name: oneLine(fromName), address: s.email },
      to,
      subject: oneLine(`[Test] ${fillVars(subject, vars, { escape: false })}`),
      html,
      text: htmlToText(html),
      attachments,
    });
  } catch (err) {
    throw new HttpError(502, `Test email failed: ${err?.response || err?.message || 'unknown error'}`);
  }
  recordSent(s.email, 1);
  recordDaily(s.email, 1);
  res.json({ ok: true, to, usage: usageOf(s) });
});

export const jobStatus = (req, res) => {
  const job = getJob(req.params.id, req.mailSession.sid);
  if (!job) throw new HttpError(404, 'Send job not found (the server may have restarted).');
  res.json({ job: summarize(job), usage: usageOf(req.mailSession) });
};

export const cancel = (req, res) => {
  const job = getJob(req.params.id, req.mailSession.sid);
  if (!job) throw new HttpError(404, 'Send job not found.');
  cancelJobsFor(req.mailSession.sid);
  res.json({ job: summarize(job) });
};

export const report = (req, res) => {
  const job = getJob(req.params.id, req.mailSession.sid);
  if (!job) throw new HttpError(404, 'Send job not found.');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="send-report.csv"');
  res.send(reportCsv(job));
};
