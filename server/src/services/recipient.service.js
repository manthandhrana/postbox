import path from 'node:path';
import { config } from '../config/index.js';
import { HttpError } from '../utils/httpError.js';

// Anything that looks like "something@something" (used to find emails inside free text, PDFs, etc.)
export const TOKEN = /[^\s,;:<>"'()[\]{}|]+@[^\s,;:<>"'()[\]{}|]+/g;
export const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

export const normKey = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const cleanToken = (t) => t.replace(/[.\-_,;]+$/, '');
const findEmail = (cell) => {
  const m = String(cell ?? '').match(TOKEN);
  return m ? cleanToken(m[0]) : null;
};

/* ---------------------------- delimited text ---------------------------- */

export function parseDelimited(text, delim = ',') {
  const s = String(text).replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"' && cell === '') inQuotes = true;
    else if (ch === delim) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function detectDelimiter(text) {
  const first = String(text).split(/\r?\n/).find((l) => l.trim()) || '';
  let best = ',';
  let bestCount = 0;
  for (const d of [',', ';', '\t', '|']) {
    const count = first.split(d).length - 1;
    if (count > bestCount) {
      best = d;
      bestCount = count;
    }
  }
  return best;
}

/* ---------------------------- rows -> recipients ---------------------------- */

// rows: array of arrays of strings. Works with or without a header row.
export function rowsToItems(rawRows) {
  const rows = rawRows.map((r) => r.map((c) => String(c ?? '').trim())).filter((r) => r.some(Boolean));
  if (!rows.length) return [];

  const hasEmail = (row) => row.some((c) => c.includes('@'));
  const first = rows[0];
  let headers = null;
  let start = 0;
  let emailCol = -1;

  const headerIdx = first.findIndex((c) => /e-?mail|^mail\b/i.test(c) && !c.includes('@') && c.length < 40);
  if (headerIdx >= 0) {
    headers = first.map(normKey);
    emailCol = headerIdx;
    start = 1;
  } else {
    const width = Math.max(...rows.map((r) => r.length));
    const counts = new Array(width).fill(0);
    rows.forEach((r) => r.forEach((c, j) => c.includes('@') && counts[j]++));
    const best = Math.max(...counts);
    if (best === 0) return [];
    emailCol = counts.indexOf(best);
    if (!hasEmail(first) && rows.length > 1) {
      headers = first.map(normKey); // a header row that does not literally say "email"
      start = 1;
    }
  }

  const items = [];
  let nameCol = -1;
  if (!headers) {
    // no header: the first other column is assumed to be the person's name
    nameCol = rows[0].findIndex((_, j) => j !== emailCol);
  }

  for (let i = start; i < rows.length; i++) {
    const row = rows[i];
    const cell = row[emailCol] ?? '';
    if (!cell) continue;
    const vars = {};
    row.forEach((v, j) => {
      if (j === emailCol || !v) return;
      const k = headers ? headers[j] : j === nameCol ? 'name' : `col${j + 1}`;
      if (k) vars[k] = v;
    });
    if (headers && !vars.name && (vars.first_name || vars.firstname)) {
      vars.name = [vars.first_name || vars.firstname, vars.last_name || vars.lastname].filter(Boolean).join(' ');
    }
    items.push({ email: findEmail(cell) || cell, vars });
  }
  return items;
}

// Free text: one email per line (optionally "Name <email>") or many emails separated by commas/spaces.
export function extractLoose(text) {
  const items = [];
  for (const line of String(text).split(/\r?\n/)) {
    const matches = (line.match(TOKEN) || []).map(cleanToken);
    if (!matches.length) continue;
    let name = '';
    if (matches.length === 1) {
      name = line
        .replace(/[^\s,;:<>"'()[\]{}|]+@[^\s,;:<>"'()[\]{}|]+/, ' ')
        .replace(/[<>"'(),;|\t]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!/^[\p{L}][\p{L}\p{M} .'-]{0,60}$/u.test(name)) name = '';
    }
    for (const email of matches) items.push({ email, vars: name ? { name } : {} });
  }
  return items;
}

export function itemsFromText(text) {
  const lines = String(text).split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const maxPerLine = lines.reduce((m, l) => Math.max(m, (l.match(TOKEN) || []).length), 0);
  if (maxPerLine > 1) return extractLoose(text);
  const need = Math.max(1, Math.ceil(lines.length * 0.6));
  const delim = ['\t', ',', ';', '|'].find((d) => lines.filter((l) => l.includes(d)).length >= need);
  if (delim) return rowsToItems(parseDelimited(text, delim));
  return extractLoose(text);
}

/* ---------------------------- validation ---------------------------- */

export function normalizeItems(items) {
  const seen = new Set();
  const recipients = [];
  const invalid = [];
  let duplicates = 0;
  for (const it of items) {
    const email = String(it.email ?? '').trim().toLowerCase();
    if (!email) continue;
    if (!EMAIL_RE.test(email) || email.length > 254) {
      invalid.push(String(it.email).trim().slice(0, 120));
    } else if (seen.has(email)) {
      duplicates++;
    } else {
      seen.add(email);
      recipients.push({ email, vars: { ...(it.vars || {}), email } });
    }
  }
  const columns = [...new Set(recipients.flatMap((r) => Object.keys(r.vars)))].filter((k) => k !== 'email');
  return { recipients, invalid, duplicates, columns };
}

/* ---------------------------- files ---------------------------- */

const cellText = (v) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((r) => r.text).join('');
    if (v.text !== undefined) return cellText(v.text);
    if (v.result !== undefined) return cellText(v.result);
    if (v.hyperlink) return String(v.hyperlink).replace(/^mailto:/i, '');
    return '';
  }
  return String(v);
};

// An .xlsx is a ZIP file. A tiny "zip bomb" can expand to gigabytes and crash the server, so the declared
// sizes in the ZIP directory are checked BEFORE anything is unpacked.
export function assertSafeZip(buf, { maxTotal = 80 * 1024 * 1024, maxEntries = 2000, maxRatio = 200 } = {}) {
  const bad = () => new HttpError(400, 'This Excel file is not valid or is too large when unpacked. Save it as .csv and try again.');
  if (buf.length < 22 || buf.readUInt32LE(0) !== 0x04034b50) throw bad();
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw bad();
  const entries = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  if (entries > maxEntries || off === 0xffffffff) throw bad();
  let total = 0;
  for (let n = 0; n < entries; n++) {
    if (off + 46 > buf.length || buf.readUInt32LE(off) !== 0x02014b50) throw bad();
    const comp = buf.readUInt32LE(off + 20);
    const raw = buf.readUInt32LE(off + 24);
    if (comp === 0xffffffff || raw === 0xffffffff) throw bad();
    if (raw > 1024 * 1024 && raw / Math.max(comp, 1) > maxRatio) throw bad();
    total += raw;
    if (total > maxTotal) throw bad();
    off += 46 + buf.readUInt16LE(off + 28) + buf.readUInt16LE(off + 30) + buf.readUInt16LE(off + 32);
  }
  return total;
}

const withTimeout = (promise, ms, message) =>
  Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new HttpError(400, message)), ms).unref())]);

async function parseXlsx(buffer) {
  assertSafeZip(buffer);
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  try {
    await withTimeout(wb.xlsx.load(buffer), 20000, 'Reading this Excel file took too long.');
  } catch {
    throw new HttpError(400, 'Could not read this Excel file. Save it as .xlsx or .csv and try again.');
  }
  const items = [];
  wb.eachSheet((ws) => {
    const rows = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals = [];
      row.eachCell({ includeEmpty: true }, (cell, n) => {
        vals[n - 1] = cellText(cell.value);
      });
      rows.push(Array.from(vals, (v) => v ?? ''));
    });
    items.push(...rowsToItems(rows));
  });
  return items;
}

async function parsePdf(buffer) {
  const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default;
  let text = '';
  try {
    ({ text } = await withTimeout(pdfParse(buffer, { max: 150 }), 20000, 'Reading this PDF took too long.'));
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, 'Could not read this PDF.');
  }
  if (!text.trim()) throw new HttpError(400, 'No text found in this PDF. Scanned PDFs (images) are not supported.');
  return extractLoose(text);
}

function parseJson(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Invalid JSON file.');
  }
  const list = Array.isArray(data) ? data : Array.isArray(data?.recipients) ? data.recipients : [];
  return list
    .map((x) => {
      if (typeof x === 'string') return { email: x, vars: {} };
      if (x && typeof x === 'object') {
        const { email, ...rest } = x;
        const vars = {};
        for (const [k, v] of Object.entries(rest)) if (v !== null && typeof v !== 'object') vars[normKey(k)] = String(v);
        return { email: String(email ?? ''), vars };
      }
      return null;
    })
    .filter(Boolean);
}

export async function parseUpload(file) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const text = () => file.buffer.toString('utf8');
  switch (ext) {
    case '.csv':
    case '.tsv':
      return rowsToItems(parseDelimited(text(), detectDelimiter(text())));
    case '.txt':
      return itemsFromText(text());
    case '.json':
      return parseJson(text());
    case '.xlsx':
      return parseXlsx(file.buffer);
    case '.pdf':
      return parsePdf(file.buffer);
    case '.xls':
      throw new HttpError(400, 'Old .xls files are not supported. In Excel choose Save As > .xlsx or .csv.');
    default:
      throw new HttpError(400, `Unsupported file type "${ext}".`);
  }
}

export async function parseRecipientsInput({ text, files = [] }) {
  const items = [];
  if (text && text.trim()) items.push(...itemsFromText(text));
  for (const f of files) items.push(...(await parseUpload(f)));
  if (items.length > config.maxParseRows) {
    throw new HttpError(413, `Too many rows (max ${config.maxParseRows}). Split the list into smaller files.`);
  }
  return normalizeItems(items);
}
