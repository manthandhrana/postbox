import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderEmail, fillVars, blankDoc, newBlock, BLOCK_TYPES, defaultProps } from '../src/lib/renderEmail.js';
import { htmlToText } from '../src/utils/text.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const tplDir = path.resolve(here, '../templates');

function allTemplates() {
  const out = [];
  for (const cat of fs.readdirSync(tplDir)) {
    for (const f of fs.readdirSync(path.join(tplDir, cat))) {
      if (f.startsWith('_')) continue;
      out.push(JSON.parse(fs.readFileSync(path.join(tplDir, cat, f), 'utf8')));
    }
  }
  return out;
}

test('there are 48 ready-made templates in 8 folders', () => {
  assert.equal(allTemplates().length, 48);
  assert.equal(fs.readdirSync(tplDir).length, 8);
});

test('every template renders to clean HTML', () => {
  for (const t of allTemplates()) {
    const html = renderEmail(t.doc, { title: t.name });
    assert.ok(html.startsWith('<!DOCTYPE html>'), t.id);
    assert.ok(!html.includes('undefined'), `${t.id} contains "undefined"`);
    assert.ok(!html.includes('[object'), `${t.id} contains [object]`);
    assert.ok(t.doc.blocks.length >= 4, `${t.id} is too short`);
  }
});

test('every block type renders from its defaults', () => {
  for (const type of BLOCK_TYPES) {
    const html = renderEmail({ settings: {}, blocks: [newBlock(type)] });
    assert.ok(html.includes('<table'), type);
    assert.ok(!html.includes('undefined'), `${type} renders "undefined"`);
    assert.ok(Object.keys(defaultProps(type)).length > 0, type);
  }
});

test('personalisation: value, fallback, escaping, case-insensitive columns', () => {
  assert.equal(fillVars('Hi {{name|there}}!', { name: 'Aarav' }), 'Hi Aarav!');
  assert.equal(fillVars('Hi {{name|there}}!', {}), 'Hi there!');
  assert.equal(fillVars('Hi {{ name | there }}!', { name: '' }), 'Hi there!');
  assert.equal(fillVars('{{First Name}}', { first_name: 'Meera' }), 'Meera');
  assert.equal(fillVars('{{name}}', { name: '<script>x</script>' }), '&lt;script&gt;x&lt;/script&gt;');
  assert.equal(fillVars('{{name}}', { name: 'A & B' }, { escape: false }), 'A & B');
  assert.equal(fillVars('{{missing}}', {}), '');
});

test('user content is escaped and dangerous URLs are neutralised', () => {
  const doc = {
    settings: {},
    blocks: [
      newBlock('text', { text: '<img src=x onerror=alert(1)> **bold** [x](javascript:alert(1))' }),
      newBlock('button', { text: 'Go', href: 'javascript:alert(1)' }),
      newBlock('html', { code: '<p onclick="x()">ok</p><script>alert(1)</script><a href="javascript:alert(1)">l</a>' }),
    ],
  };
  const html = renderEmail(doc);
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('&lt;img'));
  assert.ok(html.includes('<strong>bold</strong>'));
  assert.ok(!/href="javascript:/i.test(html));
  assert.ok(!html.includes('<script>alert'));
  assert.ok(!html.includes('onclick'));
});

test('blank document renders and has a preheader option', () => {
  const doc = blankDoc();
  doc.settings.preheader = 'Preview text';
  const html = renderEmail(doc);
  assert.ok(html.includes('Preview text'));
});

test('htmlToText keeps links and removes markup', () => {
  const text = htmlToText('<style>a{}</style><p>Hello <b>you</b></p><a href="https://x.com/a?b=1&amp;c=2">Click</a>');
  assert.ok(text.includes('Hello you'));
  assert.ok(text.includes('Click (https://x.com/a?b=1&c=2)'));
  assert.ok(!text.includes('<'));
});
