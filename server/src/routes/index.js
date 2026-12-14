import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { recipientUpload, imageUpload } from '../middlewares/upload.js';
import * as auth from '../controllers/auth.controller.js';
import * as mail from '../controllers/mail.controller.js';
import * as tpl from '../controllers/template.controller.js';
import * as rec from '../controllers/recipient.controller.js';
import * as up from '../controllers/upload.controller.js';
import * as dash from '../controllers/dashboard.controller.js';
import { saveTemplateSchema } from '../services/template.service.js';
import { store } from '../lib/store.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Try again in a few minutes.' },
});
// Per-login limiters (keyed by the session, not the IP) for the actions that can be abused to spam or exhaust resources.
const perSession = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.mailSession?.sid || req.ip,
    message: { message },
  });
const testLimiter = perSession(10 * 60 * 1000, 10, 'Too many test emails. Please wait a few minutes.');
// A bulk send is many small batch requests (see send.service.js); the daily limit is the real cap on volume.
const batchLimiter = perSession(60 * 60 * 1000, 2000, 'Too many send requests in the last hour.');
const campaignLimiter = perSession(60 * 60 * 1000, 60, 'Too many campaigns in the last hour.');
const fileLimiter = perSession(10 * 60 * 1000, 40, 'Too many uploads. Please wait a few minutes.');
const apiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 240, standardHeaders: true, legacyHeaders: false });

router.get('/health', (_req, res) => res.json({ ok: true, storage: store.kind, persistent: store.persistent }));

// --- public
router.get('/auth/providers', auth.providers);
router.post('/auth/login', loginLimiter, validate(auth.loginSchema), auth.login);

// --- everything below needs a logged-in session
router.use(apiLimiter, requireAuth);

router.get('/auth/me', auth.me);
router.post('/auth/logout', auth.logout);
router.post('/auth/verify', testLimiter, auth.verify);
router.post('/auth/test-email', testLimiter, validate(auth.testEmailSchema), auth.testEmail);
router.get('/dashboard', dash.dashboard);
router.put('/auth/limit', validate(auth.limitSchema), auth.updateLimit);

router.get('/templates', tpl.list);
router.post('/templates', validate(saveTemplateSchema), tpl.create);
router.get('/templates/:id', tpl.get);
router.put('/templates/:id', validate(saveTemplateSchema), tpl.update);
router.delete('/templates/:id', tpl.remove);

router.post('/recipients/parse', fileLimiter, recipientUpload.array('files', 5), rec.parse);
router.post('/uploads/image', fileLimiter, imageUpload.single('image'), up.uploadImage);

router.get('/mail/usage', mail.usage);
router.post('/mail/batch', batchLimiter, validate(mail.batchSchema), mail.batch);
router.post('/mail/test', testLimiter, validate(mail.testSchema), mail.sendTest);
router.post('/mail/campaigns', campaignLimiter, validate(mail.campaignSchema), mail.saveCampaign);

export default router;
