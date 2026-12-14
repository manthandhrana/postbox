import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';
import { config } from '../config/index.js';
import { BLOCK_TYPES } from '../lib/renderEmail.js';
import { HttpError } from '../utils/httpError.js';

/* ---------------------------- schema ---------------------------- */

export const docSchema = z
  .object({
    settings: z.record(z.string(), z.any()).default({}),
    blocks: z
      .array(
        z.object({
          id: z.string().max(40),
          type: z.enum(BLOCK_TYPES),
          props: z.record(z.string(), z.any()).default({}),
        }),
      )
      .max(120, 'A design can have at most 120 blocks'),
  })
  .refine((d) => JSON.stringify(d).length < 1_000_000, 'This design is too large');

export const saveTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Give the template a name').max(80),
  doc: docSchema,
});

/* ---------------------------- built-in templates (folders on disk) ---------------------------- */

const builtin = { categories: [], templates: [], byId: new Map() };

export async function loadBuiltinTemplates(dir = config.templatesDir) {
  builtin.categories = [];
  builtin.templates = [];
  builtin.byId = new Map();
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    console.warn(`No templates folder at ${dir}. Run "npm run templates:generate".`);
    return;
  }
  for (const entry of entries.filter((e) => e.isDirectory())) {
    const folder = path.join(dir, entry.name);
    let meta = { id: entry.name, label: entry.name, description: '', icon: '📁', order: 99 };
    try {
      meta = { ...meta, ...JSON.parse(await fs.readFile(path.join(folder, '_category.json'), 'utf8')) };
    } catch {
      /* folder without metadata still works */
    }
    const files = (await fs.readdir(folder)).filter((f) => f.endsWith('.json') && !f.startsWith('_')).sort();
    let count = 0;
    for (const f of files) {
      try {
        const t = JSON.parse(await fs.readFile(path.join(folder, f), 'utf8'));
        t.category = meta.id;
        builtin.templates.push(t);
        builtin.byId.set(t.id, t);
        count++;
      } catch (e) {
        console.warn(`Skipping invalid template ${entry.name}/${f}: ${e.message}`);
      }
    }
    builtin.categories.push({ ...meta, count });
  }
  builtin.categories.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
}

/* ---------------------------- custom templates (per account, JSON file) ---------------------------- */

const customFile = (email) =>
  path.join(config.dataDir, 'custom-templates', `${crypto.createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 24)}.json`);

async function readCustom(email) {
  try {
    return JSON.parse(await fs.readFile(customFile(email), 'utf8'));
  } catch {
    return [];
  }
}

async function writeCustom(email, list) {
  const file = customFile(email);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(list));
  await fs.rename(tmp, file);
}

function accentOf(doc) {
  const hero = doc.blocks.find((b) => b.type === 'hero');
  const btn = doc.blocks.find((b) => b.type === 'button');
  return hero?.props?.bg || btn?.props?.bg || '#2563eb';
}

/* ---------------------------- public API ---------------------------- */

export async function listTemplates(email) {
  const custom = await readCustom(email);
  const categories = [...builtin.categories];
  if (custom.length) {
    categories.unshift({ id: 'custom', label: 'My templates', description: 'Designs you saved', icon: '⭐', count: custom.length });
  }
  return {
    categories,
    templates: [...custom.map((c) => ({ ...c, category: 'custom', custom: true })), ...builtin.templates],
  };
}

export async function getTemplate(email, id) {
  if (id.startsWith('custom.')) {
    const t = (await readCustom(email)).find((x) => x.id === id);
    if (!t) throw new HttpError(404, 'Template not found');
    return { ...t, category: 'custom', custom: true };
  }
  const t = builtin.byId.get(id);
  if (!t) throw new HttpError(404, 'Template not found');
  return t;
}

export async function createCustom(email, { name, doc }) {
  const list = await readCustom(email);
  if (list.length >= 200) throw new HttpError(400, 'You can save up to 200 templates. Delete some first.');
  const now = Date.now();
  const t = { id: `custom.${crypto.randomUUID()}`, name, description: '', tags: [], accent: accentOf(doc), doc, createdAt: now, updatedAt: now };
  list.unshift(t);
  await writeCustom(email, list);
  return { ...t, category: 'custom', custom: true };
}

export async function updateCustom(email, id, { name, doc }) {
  const list = await readCustom(email);
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) throw new HttpError(404, 'Template not found');
  list[i] = { ...list[i], name, doc, accent: accentOf(doc), updatedAt: Date.now() };
  await writeCustom(email, list);
  return { ...list[i], category: 'custom', custom: true };
}

export async function deleteCustom(email, id) {
  const list = await readCustom(email);
  const next = list.filter((x) => x.id !== id);
  if (next.length === list.length) throw new HttpError(404, 'Template not found');
  await writeCustom(email, next);
}
