import { renderEmail, fillVars } from '../lib/renderEmail.js';
import { htmlToText, oneLine } from '../utils/text.js';
import { inlineLocalImages, sendMail, isQuotaError } from './mailer.service.js';
import { usageFor, recordSent } from './limit.service.js';
import { recordDaily } from './stats.service.js';

// Bulk sending, one small batch per request. The browser walks through the recipient list and sends the next batch
// when the previous one returns, so no request runs for long and nothing has to stay in server memory between
// requests (this is what makes it work on Vercel). Within a batch the server waits delayMs between emails.

export const MAX_CONSECUTIVE_FAILURES = 5;
export const MAX_BATCH = 50;
// Stop starting new emails after this long and let the browser send the rest in the next request.
const TIME_BUDGET_MS = 45 * 1000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reasonOf = (err) => String(err?.response || err?.message || err).slice(0, 300);

/**
 * Sends to the recipients in order and returns what happened.
 *   results:    one entry per recipient handled, in order ({ email, status: 'sent' | 'failed', error? })
 *   done:       how many of the given recipients were handled; the browser re-queues the rest
 *   stop:       null, or { status, message, reason } when the whole campaign must stop
 *   failStreak: consecutive failures so far (passed back in with the next batch)
 */
export async function sendBatch(session, { doc, subject, fromName, replyTo, recipients, delayMs, failStreak = 0 }, deps = {}) {
  const started = Date.now();
  const send = deps.sendMail || sendMail;
  const results = [];
  let streak = failStreak;
  let stop = null;

  const usage = await usageFor(session);
  if (usage.remaining < 1) {
    return {
      results,
      done: 0,
      failStreak: streak,
      usage,
      stop: {
        status: 'stopped_daily',
        message: `Your daily limit of ${usage.limit} emails was reached. The rest were not sent.`,
        reason: 'Over the daily limit',
      },
    };
  }
  const allowed = Math.min(recipients.length, usage.remaining);

  const { html: baseHtml, attachments } = await inlineLocalImages(renderEmail(doc, { title: subject }));
  const transporter = deps.transporter || session.openTransport();
  try {
    for (let i = 0; i < allowed; i++) {
      if (i > 0) {
        if (Date.now() - started + delayMs > TIME_BUDGET_MS) break;
        if (delayMs > 0) await sleep(delayMs);
      }
      const r = recipients[i];
      const vars = { sender: fromName, ...r.vars };
      try {
        const html = fillVars(baseHtml, vars);
        await send(transporter, {
          from: { name: oneLine(fromName), address: session.email },
          to: r.email,
          replyTo: replyTo || undefined,
          subject: oneLine(fillVars(subject, vars, { escape: false })),
          html,
          text: htmlToText(html),
          attachments,
          // bulk-mail best practice: lets Gmail/Outlook show their own "Unsubscribe" button
          headers: { 'List-Unsubscribe': `<mailto:${session.email}?subject=unsubscribe>` },
        });
        results.push({ email: r.email, status: 'sent' });
        streak = 0;
        await count(session.email);
      } catch (err) {
        results.push({ email: r.email, status: 'failed', error: reasonOf(err) });
        streak++;
        if (isQuotaError(err)) {
          stop = {
            status: 'stopped_limit',
            message: 'Your mail provider says the sending limit was reached. Sending was stopped; try again later.',
            reason: 'Provider limit reached',
          };
          break;
        }
        if (streak >= MAX_CONSECUTIVE_FAILURES) {
          stop = {
            status: 'stopped_errors',
            message: `Stopped after ${MAX_CONSECUTIVE_FAILURES} failures in a row. Check the errors below.`,
            reason: 'Stopped after repeated errors',
          };
          break;
        }
      }
    }
  } finally {
    if (!deps.transporter) transporter.close();
  }

  const done = results.length;
  if (!stop && done === allowed && allowed < recipients.length) {
    stop = {
      status: 'stopped_daily',
      message: `Your daily limit of ${usage.limit} emails was reached. The rest were not sent.`,
      reason: 'Over the daily limit',
    };
  }
  // The emails are already sent: a failing usage read must not turn this into an error response.
  const after = await usageFor(session).catch(() => null);
  return { results, done, stop, failStreak: streak, usage: after };
}

// Counting must never break a send that already happened: a storage hiccup is logged, not thrown.
async function count(email) {
  try {
    await recordSent(email, 1);
    await recordDaily(email, 1);
  } catch (err) {
    console.error('Could not record a sent email:', err.message);
  }
}
