import test from 'node:test';
import assert from 'node:assert/strict';
import { itemsFromText, rowsToItems, parseDelimited, normalizeItems, detectDelimiter } from '../src/services/recipient.service.js';

const emails = (r) => r.recipients.map((x) => x.email);

test('paste: one email per line, commas, spaces and noise', () => {
  const r = normalizeItems(itemsFromText('a@x.com\nb@y.org, c@z.in;  d@w.co\n  mailto:e@v.com  '));
  assert.deepEqual(emails(r), ['a@x.com', 'b@y.org', 'c@z.in', 'd@w.co', 'e@v.com']);
});

test('paste: "Name <email>" lines give a name variable', () => {
  const r = normalizeItems(itemsFromText('John Doe <john@x.com>\nAnn Lee <ann@y.com>'));
  assert.deepEqual(emails(r), ['john@x.com', 'ann@y.com']);
  assert.equal(r.recipients[0].vars.name, 'John Doe');
});

test('dedupe is case-insensitive and invalid emails are reported', () => {
  const r = normalizeItems(itemsFromText('A@x.com\na@x.com\nbad@@x.com\nnoat.com x@y\nok@ok.io'));
  assert.deepEqual(emails(r), ['a@x.com', 'ok@ok.io']);
  assert.equal(r.duplicates, 1);
  assert.ok(r.invalid.length >= 1);
});

test('csv with header: other columns become variables, first/last name merge', () => {
  const csv = 'First Name,Last Name,E-mail,Company\nAarav,Shah,aarav@x.com,Acme\nMeera,Rao,meera@y.com,"Beta, Inc"';
  const r = normalizeItems(rowsToItems(parseDelimited(csv, detectDelimiter(csv))));
  assert.deepEqual(emails(r), ['aarav@x.com', 'meera@y.com']);
  assert.equal(r.recipients[0].vars.name, 'Aarav Shah');
  assert.equal(r.recipients[1].vars.company, 'Beta, Inc');
  assert.ok(r.columns.includes('company'));
});

test('csv without header: finds the email column and treats the next column as name', () => {
  const r = normalizeItems(rowsToItems(parseDelimited('Priya,priya@x.com\nRahul,rahul@y.com', ',')));
  assert.deepEqual(emails(r), ['priya@x.com', 'rahul@y.com']);
  assert.equal(r.recipients[0].vars.name, 'Priya');
});

test('semicolon csv and tab separated paste', () => {
  assert.equal(detectDelimiter('email;name\na@x.com;A'), ';');
  const r = normalizeItems(itemsFromText('email\tname\na@x.com\tAnn\nb@y.com\tBob'));
  assert.deepEqual(emails(r), ['a@x.com', 'b@y.com']);
  assert.equal(r.recipients[1].vars.name, 'Bob');
});

test('quoted csv fields with commas and escaped quotes', () => {
  const rows = parseDelimited('a,b\n"x, y","say ""hi"""\n', ',');
  assert.deepEqual(rows, [['a', 'b'], ['x, y', 'say "hi"']]);
});

test('text pulled out of a PDF-like blob with many emails per line', () => {
  const r = normalizeItems(itemsFromText('Contact list: sales@acme.com and support@acme.com, plus ceo@acme.com.'));
  assert.deepEqual(emails(r), ['sales@acme.com', 'support@acme.com', 'ceo@acme.com']);
});

test('empty input gives empty result', () => {
  const r = normalizeItems(itemsFromText('   \n  '));
  assert.equal(r.recipients.length, 0);
});
