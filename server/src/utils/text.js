const decode = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

// Plain-text alternative for the email (improves deliverability and works in text-only clients).
export function htmlToText(html) {
  const out = String(html)
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_m, href, label) => {
      const t = label.replace(/<[^>]+>/g, '').trim();
      if (t && href && !href.startsWith('#') && t !== href) return `${t} (${href})`;
      return t || href;
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|h[1-6]|table)>/gi, '\n')
    .replace(/<\/td>/gi, ' ')
    .replace(/<[^>]+>/g, '');
  return decode(out)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Remove CR/LF so user supplied text can never inject extra mail headers.
export const oneLine = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim();
