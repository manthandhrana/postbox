import { useSyncExternalStore } from 'react';
import { api } from './api.js';

// Bulk sending runs from this browser tab: the list goes to the API in small batches, one after another, and the
// API keeps nothing in memory between them (so it can run on serverless hosts such as Vercel).
// Moving between pages of the app keeps sending. Closing or reloading the tab stops it, so the browser asks first.

export const ACTIVE = ['queued', 'running'];
const TARGET_BATCH_MS = 20000; // a batch takes about this long, so "Stop" never waits much longer
const MAX_BATCH = 20;

export const batchSizeFor = (delayMs) => Math.max(1, Math.min(MAX_BATCH, Math.floor(TARGET_BATCH_MS / Math.max(delayMs, 500))));

let state = null; // the running (or last) send, mutated while it runs
let snapshot = null; // immutable copy for React
const listeners = new Set();

function publish(job) {
  if (job !== state) return; // a send abandoned at logout must not come back
  snapshot = { ...job, failures: job.results.filter((r) => r.status === 'failed').slice(0, 100) };
  listeners.forEach((fn) => fn());
}

export const subscribeJob = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const getJob = () => snapshot;
export const useSendJob = () => useSyncExternalStore(subscribeJob, getJob);

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

function confirmLeave(e) {
  e.preventDefault();
  e.returnValue = '';
}

function skip(job, list, reason) {
  for (const r of list) {
    job.results.push({ email: r.email, status: 'skipped', error: reason });
    job.skipped++;
  }
}

const wait = (ms, job) =>
  new Promise((resolve) => {
    const end = Date.now() + ms;
    const tick = () => (job.cancel || Date.now() >= end ? resolve() : setTimeout(tick, Math.min(250, end - Date.now())));
    tick();
  });

/** Starts sending. `skipped` are recipients left out because of the daily limit (shown in the report). */
export function startJob({ doc, subject, fromName, replyTo, recipients, skipped = [], delayMs }) {
  if (state && ACTIVE.includes(state.status)) throw new Error('A send is already running. Wait for it to finish or stop it first.');
  const job = {
    id: newId(),
    status: 'running',
    subject,
    total: recipients.length + skipped.length,
    sent: 0,
    failed: 0,
    skipped: 0,
    message: '',
    stopping: false,
    usage: null,
    startedAt: Date.now(),
    finishedAt: null,
    results: [],
    cancel: false,
  };
  skip(job, skipped, 'Over the daily limit');
  state = job;
  publish(job);
  window.addEventListener('beforeunload', confirmLeave);
  run(job, { doc, subject, fromName, replyTo, delayMs }, [...recipients]);
}

async function run(job, message, queue) {
  const size = batchSizeFor(message.delayMs);
  let failStreak = 0;
  try {
    for (let first = true; queue.length; first = false) {
      if (!first) await wait(message.delayMs, job);
      if (job.cancel) return finish(job, 'cancelled', 'Stopped by you.', queue, 'Cancelled');

      const batch = queue.splice(0, size);
      let d;
      try {
        d = await api.sendBatch({ ...message, recipients: batch, failStreak });
      } catch (e) {
        // No answer (or a gateway timeout): the server may have sent some of this batch before the connection broke.
        const unsure = !e.status || e.status === 502 || e.status === 504;
        skip(job, batch, unsure ? 'Connection lost while sending: this email may or may not have been sent.' : `Not sent: ${e.message}`);
        const why = e.status === 401 ? 'You were logged out, so sending stopped.' : `Sending stopped: ${e.message}`;
        return finish(job, 'failed', why, queue, 'Not sent');
      }

      for (const r of d.results) {
        job.results.push(r);
        if (r.status === 'sent') job.sent++;
        else job.failed++;
      }
      queue.unshift(...batch.slice(d.done));
      failStreak = d.failStreak;
      if (d.usage) job.usage = d.usage;
      if (d.stop) return finish(job, d.stop.status, d.stop.message, queue, d.stop.reason);
      if (!d.done) return finish(job, 'failed', 'The server did not send anything. Try again later.', queue, 'Not sent');
      publish(job);
    }
    finish(job, 'completed', '', [], '');
  } catch (err) {
    finish(job, 'failed', `Unexpected error: ${err.message}`, queue, 'Not sent');
  }
}

function finish(job, status, message, rest, reason) {
  skip(job, rest, reason);
  Object.assign(job, { status, message, stopping: false, finishedAt: Date.now() });
  if (job !== state) return;
  window.removeEventListener('beforeunload', confirmLeave);
  publish(job);
  const { id, subject, total, sent, failed, skipped, startedAt, finishedAt } = job;
  api.saveCampaign({ id, subject, status, total, sent, failed, skipped, startedAt, finishedAt }).catch(() => {});
}

/** Stops after the batch that is on its way now. */
export function cancelJob() {
  if (!state || !ACTIVE.includes(state.status)) return;
  state.cancel = true;
  state.stopping = true;
  publish(state);
}

/** Hides a finished send. */
export function clearJob() {
  if (state && ACTIVE.includes(state.status)) return;
  state = null;
  snapshot = null;
  listeners.forEach((fn) => fn());
}

/** On logout: stop sending and forget everything about the send. */
export function abandonJob() {
  if (state) state.cancel = true;
  window.removeEventListener('beforeunload', confirmLeave);
  state = null;
  snapshot = null;
  listeners.forEach((fn) => fn());
}
