import fs from 'node:fs/promises';
import { createApp } from './app.js';
import { config } from './config/index.js';
import { initLimitStore, flushLimitStore } from './services/limit.service.js';
import { initStats, flushStats } from './services/stats.service.js';
import { loadBuiltinTemplates } from './services/template.service.js';

await fs.mkdir(config.uploadsDir, { recursive: true });
await initLimitStore();
await initStats();
await loadBuiltinTemplates();

const server = createApp().listen(config.port, () => {
  console.log(`Bulk Mailer API running on http://localhost:${config.port}`);
});

async function shutdown() {
  server.close();
  await flushLimitStore();
  await flushStats();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
