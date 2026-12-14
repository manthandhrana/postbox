import crypto from 'node:crypto';
import { fillVars } from '../lib/renderEmail.js';
import { htmlToText, oneLine } from '../utils/text.js';
import { reportCsv } from '../utils/csv.js';
import { sendMail, isQuotaError } from './mailer.service.js';
import { recordSent, flushLimitStore } from './limit.service.js';
import { recordDaily, addCampaign } from './stats.service.js';
import { touchSession } from './session.service.js';

// Send jobs run in the background inside this process and are tracked in memory.
// (If the server restarts, running jobs stop; the per-day counter is persisted separately.)
const jobs = new Map();
const MAX_CONSECUTIVE_FAILURES = 5;

const ACTIVE = ['queued', 'running'];

export function createJob({ session, baseHtml, attachments, subject, fromName, replyTo, recipients, skipped, delayMs }) {
  const job = {
    id: crypto.randomUUID(),
    sid: session.sid,
    status: 'queued',
    subject,
    total: recipients.length + skipped.length,
    sent: 0,
    failed: 0,
    skipped: skipped.length,
    results: skipped.map((r) => ({ email: r.email, status: 'skipped', error: 'Over the daily limit' })),
    createdAt: Date.now(),
    startedAt: null,
    finishedAt: null,
    message: '',
    cancelRequested: false,
  };
  jobs.set(job.id, job);
  run(job, { session, baseHtml, attachments, fromName, replyTo, recipients, delayMs }).catch((err) => {
    console.error('Job crashed:', err);
    job.status = 'failed';
    job.message = 'Unexpected error while sending.';
    job.finishedAt = Date.now();
  });
  return job;
}

async function wait(ms, job) {
  const end = Date.now() + ms;
  while (Date.now() < end && !job.cancelRequested) {
    await new Promise((r) => setTimeout(r, Math.min(250, Math.max(1, end - Date.now()))));
  }
}

function skipRest(job, queue, from, reason) {
  for (let j = from; j < queue.length; j++) {
    job.skipped++;
    job.results.push({ email: queue[j].email, status: 'skipped', error: reason });
  }
}

async function run(job, { session, baseHtml, attachments, fromName, replyTo, recipients, delayMs }) {
  job.status = 'running';
  job.startedAt = Date.now();
  let consecutiveFailures = 0;

  for (let i = 0; i < recipients.length; i++) {
    if (job.cancelRequested) {
      job.status = 'cancelled';
      job.message = 'Stopped by you.';
      skipRest(job, recipients, i, 'Cancelled');
      break;
    }
    touchSession(session.sid);
    const r = recipients[i];
    const vars = { sender: fromName, ...r.vars };
    try {
      const html = fillVars(baseHtml, vars);
      await sendMail(session.transporter, {
        from: { name: oneLine(fromName), address: session.email },
        to: r.email,
        replyTo: replyTo || undefined,
        subject: oneLine(fillVars(job.subject, vars, { escape: false })),
        html,
        text: htmlToText(html),
        attachments,
        // bulk-mail best practice: lets Gmail/Outlook show their own "Unsubscribe" button
        headers: { 'List-Unsubscribe': `<mailto:${session.email}?subject=unsubscribe>` },
      });
      job.sent++;
      consecutiveFailures = 0;
      job.results.push({ email: r.email, status: 'sent' });
      recordSent(session.email, 1);
      recordDaily(session.email, 1);
    } catch (err) {
      job.failed++;
      consecutiveFailures++;
      job.results.push({ email: r.email, status: 'failed', error: String(err?.response || err?.message || err).slice(0, 300) });
      if (isQuotaError(err)) {
        job.status = 'stopped_limit';
        job.message = 'Your mail provider says the sending limit was reached. Sending was stopped; try again later.';
        skipRest(job, recipients, i + 1, 'Provider limit reached');
        break;
      }
      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        job.status = 'stopped_errors';
        job.message = `Stopped after ${MAX_CONSECUTIVE_FAILURES} failures in a row. Check the errors below.`;
        skipRest(job, recipients, i + 1, 'Stopped after repeated errors');
        break;
      }
    }
    if (i < recipients.length - 1 && delayMs > 0) await wait(delayMs, job);
  }

  if (ACTIVE.includes(job.status)) job.status = 'completed';
  job.finishedAt = Date.now();
  addCampaign(session.email, job);
  await flushLimitStore();
}

export function getJob(id, sid) {
  const job = jobs.get(id);
  return job && job.sid === sid ? job : null;
}

export function activeJobFor(sid) {
  for (const job of jobs.values()) if (job.sid === sid && ACTIVE.includes(job.status)) return job;
  return null;
}

export function cancelJobsFor(sid) {
  for (const job of jobs.values()) if (job.sid === sid && ACTIVE.includes(job.status)) job.cancelRequested = true;
}

export function summarize(job) {
  return {
    id: job.id,
    status: job.status,
    subject: job.subject,
    total: job.total,
    sent: job.sent,
    failed: job.failed,
    skipped: job.skipped,
    message: job.message,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt,
    failures: job.results.filter((r) => r.status === 'failed').slice(0, 100),
  };
}

export { reportCsv };

setInterval(() => {
  const cutoff = Date.now() - 6 * 3600 * 1000;
  for (const [id, job] of jobs) if (job.finishedAt && job.finishedAt < cutoff) jobs.delete(id);
}, 30 * 60 * 1000).unref();
