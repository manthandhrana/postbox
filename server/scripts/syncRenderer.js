// Copies the shared email renderer into the React app so the editor preview and the real email are identical.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, '../src/lib/renderEmail.js');
const dest = path.resolve(here, '../../client/src/lib/renderEmail.js');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.copyFileSync(src, dest);
console.log('Copied renderEmail.js ->', path.relative(process.cwd(), dest));
