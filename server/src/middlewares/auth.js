import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { getSession } from '../services/session.service.js';
import { HttpError } from '../utils/httpError.js';

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please log in first.'));
  try {
    const { sid } = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    const session = getSession(sid);
    if (!session) throw new Error('no session');
    req.mailSession = session;
    next();
  } catch {
    next(new HttpError(401, 'Your session has expired. Please log in again.'));
  }
}
