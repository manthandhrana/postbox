import { getUsage } from '../services/limit.service.js';
import { getDashboardStats } from '../services/stats.service.js';
import { listTemplates } from '../services/template.service.js';
import { activeJobFor, summarize } from '../services/job.service.js';
import { PROVIDERS } from '../config/providers.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const dashboard = asyncHandler(async (req, res) => {
  const s = req.mailSession;
  const t = await listTemplates(s.email);
  const active = activeJobFor(s.sid);
  res.json({
    user: { email: s.email, providerLabel: PROVIDERS[s.provider].label, providerMax: PROVIDERS[s.provider].providerMax, dailyLimit: s.dailyLimit },
    usage: getUsage(s.email, s.dailyLimit),
    stats: getDashboardStats(s.email),
    templates: { total: t.templates.length, custom: t.templates.filter((x) => x.custom).length, categories: t.categories.filter((c) => c.id !== 'custom').length },
    activeJob: active ? summarize(active) : null,
  });
});
