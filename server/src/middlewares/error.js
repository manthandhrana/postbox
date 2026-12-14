import { ZodError } from 'zod';
import { config } from '../config/index.js';

export function notFound(req, res) {
  res.status(404).json({ message: `Not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const where = first?.path?.length ? `${first.path.join('.')}: ` : '';
    return res.status(400).json({
      message: `${where}${first?.message || 'Invalid request'}`,
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  if (err?.name === 'MulterError') {
    const message =
      err.code === 'LIMIT_FILE_SIZE' ? `File is too large (max ${config.maxUploadMb} MB).` : `Upload error: ${err.message}`;
    return res.status(400).json({ message });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request is too large.' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    message: status >= 500 && config.isProd ? 'Something went wrong on the server.' : err.message,
    ...(err.extra || {}),
  });
}
