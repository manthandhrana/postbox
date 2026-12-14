import dns from 'node:dns/promises';
import net from 'node:net';
import { HttpError } from './httpError.js';

// SSRF protection for the "custom SMTP" option: without it, anyone who can log in could make this server
// connect to internal addresses (databases, cloud metadata, other machines) and read the error messages.

const SMTP_PORTS = new Set([25, 465, 587, 2465, 2525]);

function privateV4(ip) {
  const [a, b] = ip.split('.').map(Number);
  return (
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19))
  );
}

function privateV6(ip) {
  const x = ip.toLowerCase();
  if (x === '::' || x === '::1') return true;
  if (x.startsWith('::ffff:')) {
    const v4 = x.slice(7);
    return net.isIPv4(v4) ? privateV4(v4) : true;
  }
  return /^(fc|fd|fe[89ab]|ff)/.test(x);
}

export function isPrivateIp(ip) {
  if (net.isIPv4(ip)) return privateV4(ip);
  if (net.isIPv6(ip)) return privateV6(ip);
  return true; // anything we cannot classify is treated as unsafe
}

/** Validates a user supplied SMTP host/port and returns the public IP to connect to (prevents DNS rebinding). */
export async function resolveSafeSmtp(host, port, { allowPrivate = false } = {}) {
  const h = String(host || '').trim().toLowerCase();
  if (!/^[a-z0-9.-]{1,253}$/.test(h) && !net.isIP(h)) throw new HttpError(400, 'That SMTP host name is not valid.');
  if (allowPrivate) return { address: h, servername: h };

  if (!SMTP_PORTS.has(Number(port))) {
    throw new HttpError(400, 'Use a standard SMTP port: 465 (SSL), 587 (STARTTLS), 25 or 2525.');
  }
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.localhost')) {
    throw new HttpError(400, 'Internal host names are not allowed.');
  }
  let addrs;
  if (net.isIP(h)) addrs = [{ address: h }];
  else {
    try {
      addrs = await dns.lookup(h, { all: true });
    } catch {
      throw new HttpError(400, 'Could not find that SMTP host. Check the spelling.');
    }
  }
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
    throw new HttpError(400, 'That SMTP host points to a private or internal address, so it is blocked for safety.');
  }
  return { address: addrs[0].address, servername: h };
}
