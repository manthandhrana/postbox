import { resolveSession } from '../services/session.service.js';
import { HttpError } from '../utils/httpError.js';

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please log in first.'));
  try {
    const session = await resolveSession(token);
    if (!session) return next(new HttpError(401, 'Your session has expired. Please log in again.'));
    req.mailSession = session;
    next();
  } catch (err) {
    next(err); // storage problem, not a login problem
  }
}
