import { config } from './index.js';

// SMTP presets. dailyLimit is OUR safe starting value (100 / 24h). providerMax is what the provider
// commonly documents; it can change, so the user adjusts the limit in the app.
export const PROVIDERS = {
  gmail: {
    label: 'Gmail',
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    dailyLimit: config.defaultDailyLimit,
    providerMax: 500,
    domains: ['gmail.com', 'googlemail.com'],
    googleStyle: true,
    help: 'Google Account > Security > turn on 2-Step Verification > App passwords. Create one and paste the 16-character code.',
  },
  workspace: {
    label: 'Google Workspace (own domain)',
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    dailyLimit: config.defaultDailyLimit,
    providerMax: 2000,
    domains: [],
    googleStyle: true,
    help: 'Same as Gmail: use an App password. Your Workspace admin must allow app passwords / SMTP.',
  },
  outlook: {
    label: 'Outlook / Hotmail',
    host: 'smtp.office365.com',
    port: 587,
    secure: false,
    dailyLimit: config.defaultDailyLimit,
    providerMax: 300,
    domains: ['outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'outlook.in'],
    googleStyle: false,
    help: 'Use an app password if two-step verification is on. SMTP AUTH must be enabled for the account.',
  },
  yahoo: {
    label: 'Yahoo Mail',
    host: 'smtp.mail.yahoo.com',
    port: 465,
    secure: true,
    dailyLimit: config.defaultDailyLimit,
    providerMax: 500,
    domains: ['yahoo.com', 'yahoo.in', 'yahoo.co.in', 'ymail.com'],
    googleStyle: false,
    help: 'Yahoo Account Security > Generate app password.',
  },
  custom: {
    label: 'Other / custom SMTP',
    host: '',
    port: 587,
    secure: false,
    dailyLimit: config.defaultDailyLimit,
    providerMax: 200,
    domains: [],
    googleStyle: false,
    help: 'Enter the SMTP host, port and whether the connection is SSL (port 465) or STARTTLS (port 587).',
  },
};

export function detectProvider(email) {
  const domain = String(email).split('@')[1]?.toLowerCase();
  if (!domain) return null;
  for (const [id, p] of Object.entries(PROVIDERS)) {
    if (p.domains.includes(domain)) return id;
  }
  return null;
}

export function publicProviders() {
  return Object.entries(PROVIDERS).map(([id, p]) => ({
    id,
    label: p.label,
    dailyLimit: p.dailyLimit,
    providerMax: p.providerMax,
    domains: p.domains,
    custom: id === 'custom',
    help: p.help,
  }));
}

export function resolveSmtp(providerId, { host, port, secure } = {}) {
  const p = PROVIDERS[providerId];
  if (!p) return null;
  if (providerId === 'custom') {
    if (!host) return null;
    return { host: host.trim(), port: Number(port) || 587, secure: Boolean(secure), custom: true };
  }
  return { host: p.host, port: p.port, secure: p.secure };
}
