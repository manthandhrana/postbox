// The API keeps nothing in memory between requests, so it can run on serverless hosts such as Vercel.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createFileStore, setStore, store } from '../src/lib/store.js';
import { createSession, resolveSession, destroySession, encrypt, decrypt } from '../src/services/session.service.js';
import { sendBatch } from '../src/services/send.service.js';
import { inlineLocalImages } from '../src/services/mailer.service.js';
import { setStoredLimit, getUsage } from '../src/services/limit.service.js';
import { uploadKey } from '../src/utils/uploads.js';
import { blankDoc } from '../src/lib/renderEmail.js';
import { config } from '../src/config/index.js';
import app from '../src/app.js';

const freshStore = async (opts) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bm-state-'));
  setStore(createFileStore(dir, opts));
  return dir;
};
const SMTP = { host: 'smtp.gmail.com', port: 465, secure: true };
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489', 'hex');

/* ---------- sessions ---------- */
test('the login token carries the SMTP settings and password only in encrypted form', async () => {
  await freshStore();
  const { token } = await createSession({ email: 'a@x.com', provider: 'gmail', smtp: SMTP, pass: 'my-app-password' });
  const payload = Buffer.from(token.split('.')[1], 'base64url').toString('utf8');
  assert.ok(!payload.includes('my-app-password'));
  assert.ok(!payload.includes('smtp.gmail.com'));

  const s = await resolveSession(token);
  assert.equal(s.email, 'a@x.com');
  assert.equal(s.provider, 'gmail');
  assert.ok(!JSON.stringify(s).includes('my-app-password')); // not a property of the session object
  const t = s.openTransport();
  assert.equal(t.options.auth.pass, 'my-app-password');
  t.close();
});

test('encrypted data cannot be changed or forged', () => {
  const box = encrypt({ pass: 'x' });
  assert.deepEqual(decrypt(box), { pass: 'x' });
  const raw = Buffer.from(box, 'base64url');
  raw[raw.length - 1] ^= 1;
  assert.throws(() => decrypt(raw.toString('base64url')));
});

test('tokens signed with another secret are refused', async () => {
  await freshStore();
  const { default: jwt } = await import('jsonwebtoken');
  const forged = jwt.sign({ sid: 'x', email: 'a@x.com', provider: 'gmail', c: encrypt({ smtp: SMTP, pass: 'p' }) }, 'wrong-secret');
  assert.equal(await resolveSession(forged), null);
});

test('a new login ends the older one, logout ends a session, and idle sessions expire', async () => {
  await freshStore();
  const first = await createSession({ email: 'b@x.com', provider: 'gmail', smtp: SMTP, pass: 'p' });
  const second = await createSession({ email: 'B@x.com'.toLowerCase(), provider: 'gmail', smtp: SMTP, pass: 'p' });
  assert.equal(await resolveSession(first.token), null);
  assert.ok(await resolveSession(second.token));

  assert.equal(await resolveSession(second.token, Date.now() + config.sessionIdleMs + 1000), null);

  const third = await createSession({ email: 'c@x.com', provider: 'gmail', smtp: SMTP, pass: 'p' });
  await destroySession(third.session.sid);
  assert.equal(await resolveSession(third.token), null);
});

test('without lasting storage a token still works on any machine (fully stateless)', async () => {
  await freshStore({ persistent: false });
  const { token } = await createSession({ email: 'd@x.com', provider: 'gmail', smtp: SMTP, pass: 'p' });
  assert.ok(await resolveSession(token));
});

/* ---------- batch sending ---------- */
const session = { sid: 's', email: 'sender@x.com', provider: 'gmail', openTransport: () => assert.fail('the fake transporter is used') };
const batchOf = (n, extra = {}) => ({
  doc: blankDoc(),
  subject: 'Hi {{name|there}}',
  fromName: 'Me',
  recipients: Array.from({ length: n }, (_, i) => ({ email: `r${i}@y.com`, vars: { name: `R${i}` } })),
  delayMs: 0,
  ...extra,
});
const fakeSender = (fail = () => null) => {
  const sent = [];
  return {
    sent,
    deps: {
      transporter: {},
      sendMail: async (_t, msg) => {
        const err = fail(msg);
        if (err) throw err;
        sent.push(msg);
      },
    },
  };
};

test('a batch sends to everyone, personalises the subject and counts towards the daily limit', async () => {
  await freshStore();
  const f = fakeSender();
  const r = await sendBatch(session, batchOf(3), f.deps);
  assert.equal(r.done, 3);
  assert.equal(r.stop, null);
  assert.deepEqual(r.results.map((x) => x.status), ['sent', 'sent', 'sent']);
  assert.equal(f.sent[1].subject, 'Hi R1');
  assert.equal(r.usage.used, 3);
  assert.equal((await getUsage('sender@x.com', 100)).used, 3);
});

test('a batch never goes over the daily limit and tells the browser to stop', async () => {
  await freshStore();
  await setStoredLimit('sender@x.com', 2);
  const f = fakeSender();
  const r = await sendBatch(session, batchOf(5), f.deps);
  assert.equal(f.sent.length, 2);
  assert.equal(r.done, 2);
  assert.equal(r.stop.status, 'stopped_daily');

  const again = await sendBatch(session, batchOf(1), f.deps);
  assert.equal(again.done, 0);
  assert.equal(again.stop.status, 'stopped_daily');
  assert.equal(f.sent.length, 2);
});

test('repeated failures across batches stop the campaign', async () => {
  await freshStore();
  const f = fakeSender(() => Object.assign(new Error('mailbox unavailable'), { responseCode: 550 }));
  const r = await sendBatch(session, batchOf(10, { failStreak: 3 }), f.deps);
  assert.equal(r.done, 2); // 3 earlier + 2 now = 5 in a row
  assert.equal(r.stop.status, 'stopped_errors');
  assert.equal(r.failStreak, 5);
});

test('a provider quota error stops the campaign at once', async () => {
  await freshStore();
  const f = fakeSender((msg) =>
    msg.to === 'r1@y.com' ? Object.assign(new Error('Daily user sending quota exceeded'), { responseCode: 550 }) : null,
  );
  const r = await sendBatch(session, batchOf(4), f.deps);
  assert.deepEqual(r.results.map((x) => x.status), ['sent', 'failed']);
  assert.equal(r.stop.status, 'stopped_limit');
});

/* ---------- uploaded images ---------- */
test('uploaded images are attached inline, wherever the API is hosted', async () => {
  await freshStore();
  const name = `${crypto.randomUUID()}.png`;
  await store.setBytes(uploadKey(name), PNG);
  const html = `<img src="https://api.example.com/uploads/${name}"><img src="/uploads/${name}"><img src="/uploads/../secret">`;
  const out = await inlineLocalImages(html);
  assert.equal(out.attachments.length, 1);
  assert.equal(out.attachments[0].content.length, PNG.length);
  assert.equal((out.html.match(/cid:/g) || []).length, 2);
  assert.ok(out.html.includes('/uploads/../secret')); // not ours: left alone
});

/* ---------- HTTP ---------- */
test('the API answers without any startup step and serves images from the store', async () => {
  await freshStore();
  const name = `${crypto.randomUUID()}.png`;
  await store.setBytes(uploadKey(name), PNG);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    assert.deepEqual(await (await fetch(`${base}/api/health`)).json(), { ok: true, storage: 'file', persistent: true });

    const img = await fetch(`${base}/uploads/${name}`);
    assert.equal(img.status, 200);
    assert.equal(img.headers.get('content-type'), 'image/png');
    assert.equal(Buffer.from(await img.arrayBuffer()).length, PNG.length);
    assert.equal((await fetch(`${base}/uploads/${crypto.randomUUID()}.png`)).status, 404);
    assert.equal((await fetch(`${base}/uploads/..%2Fstore`)).status, 404);

    const batch = await fetch(`${base}/api/mail/batch`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(batch.status, 401);
  } finally {
    server.close();
  }
});
