import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config/index.js';
import routes from './routes/index.js';
import { notFound, errorHandler } from './middlewares/error.js';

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

  app.use(
    '/uploads',
    express.static(config.uploadsDir, {
      index: false,
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
      },
    }),
  );

  app.use('/api', routes);
  app.use('/api', notFound);

  // Production: Express also serves the built React app (client/dist).
  const indexHtml = path.join(config.clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(config.clientDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/uploads')) return next();
      res.sendFile(indexHtml);
    });
  }

  app.use(errorHandler);
  return app;
}
