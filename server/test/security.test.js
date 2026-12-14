import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { sanitizeHtml, sanitizeStyle, renderEmail, newBlock, BLOCK_TYPES } from '../src/lib/renderEmail.js';
import { isPrivateIp, resolveSafeSmtp } from '../src/utils/netGuard.js';
import { assertNotLocked, recordFailure, recordSuccess } from '../src/services/loginGuard.service.js';
import { assertSafeZip } from '../src/services/recipient.service.js';
import { detectImageType } from '../src/controllers/upload.controller.js';
import { createFileStore, setStore } from '../src/lib/store.js';
// The send report is built in the browser now; this is the same file the React app uses.
import { reportCsv } from '../../client/src/lib/csv.js';

const freshStore = async () => setStore(createFileStore(await fs.mkdtemp(path.join(os.tmpdir(), 'bm-sec-'))));

/* ---------- custom HTML block: XSS ---------- */
const XSS = [
  '<svg/onload=alert(1)>',
  '<img/src=x/onerror=alert(1)>',
  '<img src=x onerror=alert(1)>',
  '<img src="javascript:alert(1)">',
  '<a href="javascript:alert(1)">x</a>',
  '<a href="jav&#x61;script:alert(1)">x</a>',
  '<a href="&#106;avascript:alert(1)">x</a>',
  '<a href="  JaVaScRiPt:alert(1)">x</a>',
  '<a href="data:text/html;base64,PHNjcmlwdD4=">x</a>',
  '<script>alert(1)</script>',
  '<SCRIPT SRC=//evil.js></SCRIPT>',
  '<iframe src="//evil"></iframe>',
  '<object data="//evil"></object>',
  '<math><mtext><img src=x onerror=alert(1)>',
  '<style>@import "//evil.css"</style>',
  '<div style="background:url(javascript:alert(1))">x</div>',
  '<div style="position:fixed;top:0;left:0;width:100%;height:100%">overlay</div>',
  '<div style="width:expression(alert(1))">x</div>',
  '<p onclick="alert(1)">x</p>',
  '<form action="//evil"><input name=p></form>',
  '<a href="https://ok.com" onmouseover="alert(1)">x</a>',
  '<<script>alert(1)//<</script>',
  '<img src="https://x.com/a.png" onload="alert(1)">',
  '<base href="//evil/">',
  '<meta http-equiv="refresh" content="0;url=//evil">',
];

test('custom HTML block: no known XSS vector survives sanitising', () => {
  for (const v of XSS) {
    const out = sanitizeHtml(v);
    assert.ok(!/<script|<svg|<iframe|<object|<form|<style|<meta|<base|<math/i.test(out), `tag survived: ${v} -> ${out}`);
    assert.ok(!/\son[a-z]+\s*=/i.test(out), `event handler survived: ${v} -> ${out}`);
    assert.ok(!/(href|src)="\s*(javascript|data|vbscript):/i.test(out), `bad url survived: ${v} -> ${out}`);
    assert.ok(!/url\s*\(|expression|position\s*:/i.test(out), `bad css survived: ${v} -> ${out}`);
  }
});

test('custom HTML block keeps harmless formatting', () => {
  const out = sanitizeHtml('<p style="color:#333;font-size:14px">Hi <b>there</b> <a href="https://a.com/x?y=1&amp;z=2">link</a></p>');
  assert.match(out, /<p style="color:#333;font-size:14px">/);
  assert.match(out, /<b>there<\/b>/);
  assert.match(out, /href="https:\/\/a\.com\/x\?y=1&amp;z=2"/);
  assert.match(out, /rel="noopener noreferrer"/);
});

test('sanitizeStyle only allows plain layout and colour properties', () => {
  assert.equal(sanitizeStyle('color:red; position:absolute; background:url(x); margin:0 auto'), 'color:red;margin:0 auto');
});

test('rendering never lets a value escape its attribute', () => {
  const evil = '"><script>alert(1)</script>';
  const doc = {
    settings: { bg: evil, fontFamily: evil, linkColor: evil, preheader: evil },
    blocks: BLOCK_TYPES.map((t) =>
      newBlock(t, { text: evil, title: evil, brand: evil, name: evil, label: evil, src: evil, href: evil, items: evil, code: evil, accent: evil, bg: evil, color: evil }),
    ),
  };
  const html = renderEmail(doc);
  assert.ok(!html.includes('<script>alert'), 'script tag leaked into the email');
});

/* ---------- SSRF ---------- */
test('private, loopback and metadata addresses are classified as private', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.0.5', '172.16.0.1', '172.31.255.255', '169.254.169.254', '0.0.0.0', '100.64.0.1', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', 'not-an-ip']) {
    assert.equal(isPrivateIp(ip), true, ip);
  }
  for (const ip of ['8.8.8.8', '172.32.0.1', '142.250.1.1', '2607:f8b0:4004:c07::6a']) assert.equal(isPrivateIp(ip), false, ip);
});

test('custom SMTP host: internal targets and odd ports are refused', async () => {
  await assert.rejects(resolveSafeSmtp('localhost', 587), /not allowed/);
  await assert.rejects(resolveSafeSmtp('127.0.0.1', 587), /private/);
  await assert.rejects(resolveSafeSmtp('169.254.169.254', 587), /private/);
  await assert.rejects(resolveSafeSmtp('8.8.8.8', 6379), /standard SMTP port/);
  await assert.rejects(resolveSafeSmtp('bad host!', 587), /not valid/);
  assert.equal((await resolveSafeSmtp('8.8.8.8', 587)).address, '8.8.8.8');
  assert.equal((await resolveSafeSmtp('127.0.0.1', 1025, { allowPrivate: true })).address, '127.0.0.1');
});

/* ---------- brute force ---------- */
test('5 wrong passwords lock the account for 15 minutes; success resets the account counter', async () => {
  await freshStore();
  const t = 1_000_000;
  for (let i = 0; i < 4; i++) await recordFailure('a@x.com', '1.1.1.1', t + i);
  await assert.doesNotReject(() => assertNotLocked('a@x.com', '9.9.9.9', t + 10));
  await recordFailure('a@x.com', '1.1.1.1', t + 5);
  await assert.rejects(() => assertNotLocked('a@x.com', '9.9.9.9', t + 10), /Too many failed/); // locked from any IP
  await assert.rejects(() => assertNotLocked('other@x.com', '1.1.1.1', t + 10), /Too many failed/); // and that IP is locked for others
  await assert.doesNotReject(() => assertNotLocked('a@x.com', '9.9.9.9', t + 16 * 60 * 1000)); // lock expires
  await freshStore();
  await recordFailure('b@x.com', '2.2.2.2', t);
  await recordSuccess('b@x.com');
  for (let i = 0; i < 3; i++) await recordFailure('b@x.com', '3.3.3.3', t + i);
  await assert.doesNotReject(() => assertNotLocked('b@x.com', '3.3.3.3', t + 10));
});

/* ---------- uploads and files ---------- */
test('image type comes from file bytes, not from the name or claimed type', () => {
  assert.equal(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>')), null);
  assert.equal(detectImageType(Buffer.from('<?php system($_GET[0]); ?>      ')), null);
  assert.equal(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0, 0])), 'png');
});

function fakeZip(uncompressed, count = 1) {
  const data = zlib.deflateRawSync(Buffer.alloc(uncompressed));
  const name = Buffer.from('a.xml');
  const locals = [];
  const cds = [];
  let offset = 0;
  for (let i = 0; i < count; i++) {
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt32LE(data.length, 18);
    lh.writeUInt32LE(uncompressed, 22);
    lh.writeUInt16LE(name.length, 26);
    const local = Buffer.concat([lh, name, data]);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt32LE(data.length, 20);
    cd.writeUInt32LE(uncompressed, 24);
    cd.writeUInt16LE(name.length, 28);
    cd.writeUInt32LE(offset, 42);
    cds.push(Buffer.concat([cd, name]));
    locals.push(local);
    offset += local.length;
  }
  const cdBuf = Buffer.concat(cds);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(count, 8);
  eocd.writeUInt16LE(count, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cdBuf, eocd]);
}

test('zip bombs are rejected before an .xlsx is unpacked', () => {
  assert.doesNotThrow(() => assertSafeZip(fakeZip(50_000)));
  assert.throws(() => assertSafeZip(fakeZip(200 * 1024 * 1024)), /too large|not valid/); // ~200 MB from a tiny file
  assert.throws(() => assertSafeZip(fakeZip(10, 3000)), /not valid|too large/); // too many entries
  assert.throws(() => assertSafeZip(Buffer.from('not a zip at all, just some text here')), /not valid/);
});

test('CSV report cannot carry spreadsheet formulas', () => {
  const csv = reportCsv({ results: [{ email: '=HYPERLINK("http://evil")', status: 'failed', error: '+cmd|calc' }] });
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /"'\+cmd/);
});
