import { usageFor } from '../services/limit.service.js';
import { getDashboardStats } from '../services/stats.service.js';
import { listTemplates } from '../services/template.service.js';
import { PROVIDERS } from '../config/providers.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const dashboard = asyncHandler(async (req, res) => {
  const s = req.mailSession;
  const [t, usage, stats] = await Promise.all([listTemplates(s.email), usageFor(s), getDashboardStats(s.email)]);
  res.json({
    user: { email: s.email, providerLabel: PROVIDERS[s.provider].label, providerMax: PROVIDERS[s.provider].providerMax, dailyLimit: usage.limit },
    usage,
    stats,
    templates: { total: t.templates.length, custom: t.templates.filter((x) => x.custom).length, categories: t.categories.filter((c) => c.id !== 'custom').length },
  });
});
