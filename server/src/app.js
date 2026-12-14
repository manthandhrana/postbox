import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config/index.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middlewares/error.js';
import { serveUpload } from './controllers/upload.controller.js';
import { loadBuiltinTemplates } from './services/template.service.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);

  // The editor shows images from anywhere on the web, so img-src is opened up; everything else stays strict.
  const directives = helmet.contentSecurityPolicy.getDefaultDirectives();
  directives['img-src'] = ["'self'", 'data:', 'https:', 'http:'];
  directives['upgrade-insecure-requests'] = null;
  app.use(
    helmet({
      contentSecurityPolicy: { directives },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    helmet.permittedCrossDomainPolicies(),
  );
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    next();
  });
  app.use(cors({ origin: config.clientOrigins, methods: ['GET', 'POST', 'PUT', 'DELETE'], allowedHeaders: ['Content-Type', 'Authorization'], maxAge: 600 }));
  // Defence in depth: browsers send an Origin header on cross-site writes. Reject writes from sites we do not know.
  app.use('/api', (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.headers.origin;
    if (!origin) return next();
    let host = '';
    try {
      host = new URL(origin).host;
    } catch {
      /* malformed origin is rejected below */
    }
    if (config.clientOrigins.includes(origin) || host === req.headers.host) return next();
    return res.status(403).json({ message: 'This request came from an unknown website.' });
  });
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store'); // responses can contain account data
    next();
  });
  app.use(morgan(config.isProd ? 'combined' : 'dev')); // request lines only, bodies (passwords) are never logged
  app.use(express.json({ limit: '2mb' }));

  // The ready-made templates are read from disk once, on the first request (serverless functions have no startup hook).
  app.use((_req, _res, next) => {
    templatesReady ||= loadBuiltinTemplates();
    templatesReady.then(() => next(), next);
  });

  app.get('/uploads/:name', serveUpload);
  app.use('/api', routes);
  app.use('/api', notFound);

  // Single-server mode: Express also serves the built React app (client/dist). Not used on Vercel.
  const indexHtml = path.join(config.clientDist, 'index.html');
  if (!config.isVercel && fs.existsSync(indexHtml)) {
    app.use(express.static(config.clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/uploads')) return next();
      res.sendFile(indexHtml);
    });
  } else {
    app.get('/', (_req, res) => res.json({ name: 'Postbox API', ok: true, health: '/api/health' }));
  }

  app.use(errorHandler);
  return app;
}

let templatesReady = null;

// Vercel imports this file and uses the default export as the request handler. `npm start` uses it too (server.js).
const app = createApp();
export default app;
