// Long-running server (local development, Render, any VPS). On Vercel this file is not used: Vercel imports app.js.
import app from './app.js';
import { config } from './config/index.js';
import { store } from './lib/store.js';

const server = app.listen(config.port, () => {
  console.log(`Bulk Mailer API running on http://localhost:${config.port} (storage: ${store.kind})`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
