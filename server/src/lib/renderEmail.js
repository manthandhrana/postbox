// renderEmail.js
// Shared by the server (building the HTML that is actually sent) and the React editor (live preview).
// Pure ES module, zero dependencies. The client copy must stay identical: run `npm run sync:renderer` in /server.

export const DEFAULT_SETTINGS = {
  bg: '#f3f4f6',
  contentBg: '#ffffff',
  width: 600,
  fontFamily: 'Arial, Helvetica, sans-serif',
  textColor: '#1f2937',
  linkColor: '#2563eb',
  preheader: '',
  radius: 0,
};

export const FONT_OPTIONS = [
  ['Arial, Helvetica, sans-serif', 'Arial'],
  ['Georgia, Times New Roman, serif', 'Georgia'],
  ['Verdana, Geneva, sans-serif', 'Verdana'],
  ['Tahoma, Geneva, sans-serif', 'Tahoma'],
  ['Trebuchet MS, Helvetica, sans-serif', 'Trebuchet MS'],
  ['Courier New, Courier, monospace', 'Courier New'],
  ['Helvetica Neue, Helvetica, Arial, sans-serif', 'Helvetica Neue'],
  ['Palatino Linotype, Palatino, Book Antiqua, serif', 'Palatino'],
  ['Segoe UI, Roboto, Helvetica, Arial, sans-serif', 'Segoe UI'],
];

export const BLOCK_TYPES = [
  'header', 'hero', 'heading', 'text', 'image', 'icon', 'button', 'card', 'columns', 'steps', 'stats',
  'testimonial', 'list', 'coupon', 'quote', 'table', 'signature', 'social', 'divider', 'spacer', 'footer', 'html',
];

export const BLOCK_DEFAULTS = {
  heading: { eyebrow: '', eyebrowColor: '#2563eb', text: 'Your headline here', fontSize: 28, color: '', align: 'center', padY: 12, padX: 32 },
  text: {
    text: 'Write your message here. Use {{name|there}} to personalise every email.\n\nUse **bold** and [links](https://example.com) too.',
    fontSize: 16, lineHeight: 1.6, color: '', align: 'left', padY: 8, padX: 32,
  },
  image: { src: '', alt: '', widthPct: 100, align: 'center', link: '', radius: 0, padY: 0, padX: 0 },
  button: {
    text: 'Click here', href: 'https://', bg: '#2563eb', color: '#ffffff', radius: 8, fontSize: 16,
    btnPadY: 14, btnPadX: 28, align: 'center', padY: 16, padX: 32,
  },
  divider: { color: '#e5e7eb', thickness: 1, style: 'solid', padY: 12, padX: 32 },
  spacer: { height: 24 },
  hero: {
    emoji: '', eyebrow: '', image: '', bg: '#2563eb', bgImage: '', title: 'Big announcement', subtitle: 'A short line that supports the headline.',
    titleColor: '#ffffff', subColor: '#dbeafe', titleSize: 34, subSize: 17, buttonText: 'Learn more',
    buttonUrl: 'https://', buttonBg: '#ffffff', buttonColor: '#2563eb', align: 'center', padY: 48, padX: 32,
  },
  columns: {
    items: [
      { emoji: '⚡', image: '', title: 'Fast', text: 'One short line about this point.' },
      { emoji: '🔒', image: '', title: 'Secure', text: 'One short line about this point.' },
      { emoji: '📈', image: '', title: 'Clear', text: 'One short line about this point.' },
    ],
    titleColor: '', textColor: '', align: 'center', fontSize: 15, padY: 16, padX: 24, bg: '',
    cardBg: '', cardBorder: '', cardRadius: 12,
  },
  coupon: {
    label: 'Use code', code: 'SAVE20', note: 'Valid till 30 November', bg: '#fef3c7',
    borderColor: '#f59e0b', codeColor: '#b45309', padY: 16, padX: 32,
  },
  quote: { text: 'A short testimonial or highlighted sentence.', author: 'Name, Role', color: '', accent: '#2563eb', fontSize: 18, padY: 16, padX: 32 },
  table: {
    rows: [
      { label: 'Item one', value: '₹999' },
      { label: 'Item two', value: '₹499' },
      { label: 'Total', value: '₹1,498' },
    ],
    labelColor: '#6b7280', valueColor: '', border: '#e5e7eb', fontSize: 15, boldLast: true, padY: 12, padX: 32,
  },
  social: {
    links: [
      { label: 'Website', href: 'https://' },
      { label: 'Instagram', href: 'https://' },
      { label: 'LinkedIn', href: 'https://' },
    ],
    color: '#2563eb', align: 'center', padY: 12, padX: 32,
  },
  footer: {
    text: 'You are receiving this email because you are in our contact list.\nReply with "unsubscribe" to stop receiving emails.',
    color: '#9ca3af', fontSize: 12, align: 'center', padY: 20, padX: 32,
  },
  html: { code: '<p style="margin:0;">Custom HTML goes here</p>', padY: 0, padX: 0 },
  header: {
    brand: 'Your Brand', emoji: '✉️', logo: '', accent: '#2563eb', color: '', bg: '#ffffff', align: 'left', line: true,
    links: [{ label: 'Website', href: 'https://' }, { label: 'Contact', href: 'https://' }], padY: 18, padX: 32,
  },
  card: {
    eyebrow: 'Highlight', title: 'A clear, short card title', text: 'Use a card to make one important message stand out from the rest of the email.',
    buttonText: 'Learn more', buttonUrl: 'https://', accent: '#2563eb', bg: '#f8fafc', border: '#e2e8f0', radius: 14,
    accentBar: false, align: 'left', innerPad: 24, titleColor: '', padY: 12, padX: 32,
  },
  steps: {
    items: [
      { title: 'Create your account', text: 'It takes less than a minute.' },
      { title: 'Set things up', text: 'Add your details and preferences.' },
      { title: 'Start using it', text: 'Everything is ready for you.' },
    ],
    accent: '#2563eb', numberColor: '#ffffff', titleColor: '', textColor: '', padY: 12, padX: 32,
  },
  stats: {
    items: [
      { value: '10K+', label: 'Happy customers' },
      { value: '98%', label: 'Satisfaction' },
      { value: '24/7', label: 'Support' },
    ],
    valueColor: '#2563eb', labelColor: '#6b7280', bg: '', dividers: true, padY: 20, padX: 24,
  },
  testimonial: {
    text: '“This changed the way we work. Simple, reliable and exactly what we needed.”', name: 'Priya Sharma', role: 'Founder, Example Co.',
    avatar: '', stars: true, accent: '#2563eb', bg: '#f8fafc', border: '#e2e8f0', radius: 14, padY: 12, padX: 32,
  },
  list: {
    items: 'First benefit goes here\nSecond benefit goes here\nThird benefit goes here', marker: '✓', markerColor: '#16a34a',
    color: '', fontSize: 16, padY: 8, padX: 32,
  },
  icon: { src: '', size: 56, bg: '#eff6ff', radius: 50, align: 'center', link: '', alt: '', label: '', labelColor: '', padY: 14, padX: 32 },
  signature: {
    greeting: 'Warm regards,', name: '{{sender|Your Name}}', role: 'Your role · Your company', contact: 'you@example.com · +91 00000 00000',
    accent: '#2563eb', avatar: '', padY: 14, padX: 32,
  },
};

export function defaultProps(type) {
  return JSON.parse(JSON.stringify(BLOCK_DEFAULTS[type] || {}));
}

export const makeId = () => Math.random().toString(36).slice(2, 10);

export function newBlock(type, props = {}) {
  return { id: makeId(), type, props: { ...defaultProps(type), ...props } };
}

export function blankDoc() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    blocks: [
      newBlock('heading', { text: 'Hello {{name|there}} 👋' }),
      newBlock('text'),
      newBlock('button', { text: 'Visit our website' }),
      newBlock('footer'),
    ],
  };
}

/* ------------------------------ helpers ------------------------------ */

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
export const escapeHtml = esc;

const num = (v, def, min = 0, max = 1000) => {
  const x = Number(v);
  if (!Number.isFinite(x)) return def;
  return Math.min(max, Math.max(min, x));
};

const col = (v, def = '') => {
  const s = String(v ?? '').trim();
  if (/^#[0-9a-f]{3,8}$/i.test(s) || /^[a-z]{3,20}$/i.test(s) || /^rgba?\(\s*[\d.\s,%]+\)$/i.test(s)) return s;
  return def;
};

const align = (v) => (['left', 'center', 'right'].includes(v) ? v : 'left');

function safeUrl(u) {
  const s = String(u ?? '').trim();
  if (!s) return '#';
  if (/^(https?:|mailto:|tel:)/i.test(s) || /^[/#]/.test(s) || s.startsWith('{{')) return s;
  return `https://${s}`;
}

function cssUrl(u) {
  return safeUrl(u)
    .replace(/'/g, '%27')
    .replace(/"/g, '%22')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/\s/g, '%20');
}

// Minimal inline formatting: **bold**, [label](url) and line breaks. Input is escaped first.
function inline(text, linkColor) {
  let s = esc(text);
  s = s.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(
    /\[([^\]]+)\]\(([^)\s]+)\)/g,
    (_m, label, url) => `<a href="${safeUrl(url)}" style="color:${linkColor};text-decoration:underline;">${label}</a>`,
  );
  return s.replace(/\r?\n/g, '<br>');
}

/* ------------------------------ HTML sanitiser (for the "Custom HTML" block) ------------------------------ */
// Allow-list tokenizer: the output is REBUILT from validated tags, attributes and styles. Anything it does not
// understand is turned into harmless text, so there is no regex "blacklist" to bypass.

const SAFE_TAGS = new Set([
  'a', 'b', 'strong', 'i', 'em', 'u', 's', 'p', 'br', 'span', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'img', 'hr', 'small', 'sub', 'sup', 'center', 'blockquote', 'code', 'pre',
]);
const VOID_TAGS = new Set(['br', 'img', 'hr']);
const DROP_WITH_CONTENT = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'textarea', 'title', 'xmp', 'svg', 'math', 'select',
  'option', 'button', 'form', 'head', 'video', 'audio', 'canvas', 'applet', 'frameset', 'noframes', 'plaintext', 'link', 'meta', 'base',
]);
const STYLE_PROPS = new Set([
  'color', 'background', 'background-color', 'font', 'font-size', 'font-weight', 'font-style', 'font-family', 'line-height',
  'letter-spacing', 'text-align', 'text-decoration', 'text-transform', 'vertical-align', 'padding', 'padding-top', 'padding-right',
  'padding-bottom', 'padding-left', 'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'border', 'border-top',
  'border-right', 'border-bottom', 'border-left', 'border-radius', 'border-color', 'border-style', 'border-width', 'border-collapse',
  'border-spacing', 'width', 'max-width', 'min-width', 'height', 'display', 'word-break',
]);
const DISPLAY_OK = new Set(['block', 'inline', 'inline-block', 'table', 'table-cell', 'none']);
const TAG_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9]{0,15})((?:\s+[a-zA-Z_:][-a-zA-Z0-9_:.]*(?:\s*=\s*(?:"[^"<>]*"|'[^'<>]*'|[^\s"'=<>`]+))?)*)\s*\/?>/y;
const ATTR_RE = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const decodeBasic = (v) =>
  String(v).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const escText = (t) =>
  t
    .replace(/&(?!(?:[a-zA-Z][a-zA-Z0-9]{1,31}|#\d{1,7}|#[xX][0-9a-fA-F]{1,6});)/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export function sanitizeStyle(raw) {
  const out = [];
  for (const decl of decodeBasic(raw).split(';')) {
    const i = decl.indexOf(':');
    if (i < 1) continue;
    const prop = decl.slice(0, i).trim().toLowerCase();
    const value = decl.slice(i + 1).trim();
    if (!STYLE_PROPS.has(prop) || !value || value.length > 160) continue;
    if (!/^[\w\s#%.,()!'/+-]*$/.test(value)) continue; // no quotes ("), no url(), no backslash, no entities
    if (/url\s*\(|expression|javascript|import|behavior|binding|var\s*\(|calc\s*\(/i.test(value)) continue;
    if (prop === 'display' && !DISPLAY_OK.has(value.toLowerCase())) continue;
    out.push(`${prop}:${value}`);
  }
  return out.join(';');
}

function cleanAttr(tag, name, rawValue) {
  const v = decodeBasic(rawValue ?? '').trim();
  const digits = /^\d{1,4}$/;
  switch (name) {
    case 'style': {
      const st = sanitizeStyle(v);
      return st ? ` style="${esc(st)}"` : '';
    }
    case 'align':
      return ['left', 'center', 'right', 'justify'].includes(v.toLowerCase()) ? ` align="${v.toLowerCase()}"` : '';
    case 'valign':
      return ['top', 'middle', 'bottom'].includes(v.toLowerCase()) ? ` valign="${v.toLowerCase()}"` : '';
    case 'width':
    case 'height':
      return /^\d{1,4}%?$/.test(v) ? ` ${name}="${v}"` : '';
    case 'bgcolor':
      return col(v) ? ` bgcolor="${col(v)}"` : '';
    case 'role':
      return v === 'presentation' ? ' role="presentation"' : '';
    case 'title':
    case 'alt':
      return tag === 'img' || name === 'title' ? ` ${name}="${esc(v.slice(0, 200))}"` : '';
    case 'colspan':
    case 'rowspan':
    case 'border':
    case 'cellpadding':
    case 'cellspacing':
      return digits.test(v) ? ` ${name}="${v}"` : '';
    case 'href':
      return tag === 'a' ? ` href="${esc(safeUrl(v))}"` : '';
    case 'src': {
      if (tag !== 'img') return '';
      if (/^https?:\/\//i.test(v) || /^\/uploads\/[\w.-]+$/.test(v)) return ` src="${esc(v)}"`;
      return null; // an <img> without a safe src is dropped completely
    }
    default:
      return '';
  }
}

export function sanitizeHtml(code) {
  const src = String(code || '').slice(0, 200000);
  const stack = [];
  let out = '';
  let i = 0;
  while (i < src.length && out.length < 400000) {
    const lt = src.indexOf('<', i);
    if (lt === -1) {
      out += escText(src.slice(i));
      break;
    }
    out += escText(src.slice(i, lt));
    TAG_RE.lastIndex = lt;
    const m = TAG_RE.exec(src);
    if (!m) {
      out += '&lt;';
      i = lt + 1;
      continue;
    }
    i = lt + m[0].length;
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();

    if (DROP_WITH_CONTENT.has(tag)) {
      if (!closing && !VOID_TAGS.has(tag)) {
        const end = src.toLowerCase().indexOf(`</${tag}`, i);
        if (end === -1) i = src.length;
        else {
          const gt = src.indexOf('>', end);
          i = gt === -1 ? src.length : gt + 1;
        }
      }
      continue;
    }
    if (!SAFE_TAGS.has(tag)) continue; // unknown tag: drop the tag, keep its text

    if (closing) {
      const at = stack.lastIndexOf(tag);
      if (at === -1) continue;
      while (stack.length > at) out += `</${stack.pop()}>`;
      continue;
    }

    let attrs = '';
    let dropTag = false;
    const seen = new Set();
    ATTR_RE.lastIndex = 0;
    let a;
    while ((a = ATTR_RE.exec(m[3] || ''))) {
      const name = a[1].toLowerCase();
      if (seen.has(name) || name.startsWith('on')) continue;
      seen.add(name);
      const res = cleanAttr(tag, name, a[2] ?? a[3] ?? a[4] ?? '');
      if (res === null) dropTag = true;
      else attrs += res;
    }
    if (dropTag) continue;
    if (tag === 'a') attrs += ' target="_blank" rel="noopener noreferrer"';
    out += `<${tag}${attrs}>`;
    if (!VOID_TAGS.has(tag)) {
      if (stack.length >= 60) {
        out = out.slice(0, out.lastIndexOf('<'));
        continue;
      }
      stack.push(tag);
    }
  }
  while (stack.length) out += `</${stack.pop()}>`;
  return out;
}

const ff = (s) => `font-family:${String(s.fontFamily || DEFAULT_SETTINGS.fontFamily).replace(/[^\w\s,-]/g, '')};`;
const pad = (p, y = 0, x = 0) => `${num(p.padY, y, 0, 200)}px ${num(p.padX, x, 0, 200)}px`;

function buttonHtml({ text, href, bg, color, radius, fontSize, py, px }) {
  return `<a href="${esc(safeUrl(href))}" target="_blank" style="display:inline-block;background:${bg};color:${color};font-size:${fontSize}px;font-weight:700;line-height:1.2;text-decoration:none;padding:${py}px ${px}px;border-radius:${radius}px;">${esc(text)}</a>`;
}

export function normSettings(st = {}) {
  const d = DEFAULT_SETTINGS;
  return {
    bg: col(st.bg, d.bg),
    contentBg: col(st.contentBg, d.contentBg),
    width: num(st.width, d.width, 320, 800),
    fontFamily: String(st.fontFamily || d.fontFamily),
    textColor: col(st.textColor, d.textColor),
    linkColor: col(st.linkColor, d.linkColor),
    preheader: String(st.preheader || ''),
    radius: num(st.radius, d.radius, 0, 32),
  };
}

const eyebrowHtml = (t, c) =>
  `<div style="font-size:12px;line-height:1.2;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${c};padding-bottom:10px;">${esc(t)}</div>`;

const stars = (c) => `<div style="font-size:18px;letter-spacing:2px;color:${c};padding-bottom:10px;">★★★★★</div>`;

/* ------------------------------ block renderers ------------------------------ */

const R = {
  heading(p, s) {
    const eb = p.eyebrow ? eyebrowHtml(p.eyebrow, col(p.eyebrowColor, '#2563eb')) : '';
    return `<tr><td style="${ff(s)}padding:${pad(p, 12, 32)};text-align:${align(p.align)};font-size:${num(p.fontSize, 28, 10, 96)}px;line-height:1.25;font-weight:700;color:${col(p.color, s.textColor)};">${eb}${inline(p.text, s.linkColor)}</td></tr>`;
  },

  text(p, s) {
    return `<tr><td style="${ff(s)}padding:${pad(p, 8, 32)};text-align:${align(p.align)};font-size:${num(p.fontSize, 16, 10, 40)}px;line-height:${num(p.lineHeight, 1.6, 1, 3)};color:${col(p.color, s.textColor)};">${inline(p.text, s.linkColor)}</td></tr>`;
  },

  image(p, _s, o) {
    const src = String(p.src || '').trim();
    if (!src) {
      return o.editor
        ? `<tr><td style="padding:${pad(p, 8, 32)};"><div style="border:2px dashed #cbd5e1;border-radius:8px;padding:36px 12px;text-align:center;color:#94a3b8;font:14px Arial,sans-serif;">Add an image</div></td></tr>`
        : '';
    }
    const m = p.align === 'center' ? '0 auto' : p.align === 'right' ? '0 0 0 auto' : '0';
    let img = `<img src="${esc(safeUrl(src))}" alt="${esc(p.alt)}" style="display:block;width:${num(p.widthPct, 100, 5, 100)}%;max-width:100%;height:auto;border:0;margin:${m};border-radius:${num(p.radius, 0, 0, 100)}px;">`;
    if (p.link) img = `<a href="${esc(safeUrl(p.link))}" target="_blank" style="text-decoration:none;">${img}</a>`;
    return `<tr><td style="padding:${pad(p, 0, 0)};">${img}</td></tr>`;
  },

  button(p, s) {
    const btn = buttonHtml({
      text: p.text,
      href: p.href,
      bg: col(p.bg, '#2563eb'),
      color: col(p.color, '#ffffff'),
      radius: num(p.radius, 8, 0, 60),
      fontSize: num(p.fontSize, 16, 10, 40),
      py: num(p.btnPadY, 14, 4, 60),
      px: num(p.btnPadX, 28, 8, 120),
    });
    return `<tr><td style="${ff(s)}padding:${pad(p, 16, 32)};text-align:${align(p.align)};">${btn}</td></tr>`;
  },

  divider(p) {
    return `<tr><td style="padding:${pad(p, 12, 32)};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:${num(p.thickness, 1, 1, 12)}px ${['solid', 'dashed', 'dotted'].includes(p.style) ? p.style : 'solid'} ${col(p.color, '#e5e7eb')};font-size:0;line-height:0;height:1px;">&nbsp;</td></tr></table></td></tr>`;
  },

  spacer(p) {
    const h = num(p.height, 24, 1, 200);
    return `<tr><td style="height:${h}px;line-height:${h}px;font-size:0;">&nbsp;</td></tr>`;
  },

  hero(p, s) {
    const bg = col(p.bg, '#2563eb');
    const al = align(p.align);
    const tc = col(p.titleColor, '#ffffff');
    const sc = col(p.subColor, '#dbeafe');
    const img = p.bgImage ? `background-image:url('${cssUrl(p.bgImage)}');background-size:cover;background-position:center;` : '';
    const btn = p.buttonText
      ? `<div style="padding-top:22px;">${buttonHtml({
          text: p.buttonText,
          href: p.buttonUrl,
          bg: col(p.buttonBg, '#ffffff'),
          color: col(p.buttonColor, '#2563eb'),
          radius: 8,
          fontSize: 16,
          py: 14,
          px: 28,
        })}</div>`
      : '';
    const sub = p.subtitle
      ? `<div style="font-size:${num(p.subSize, 17, 10, 40)}px;line-height:1.5;color:${sc};padding-top:12px;">${inline(p.subtitle, sc)}</div>`
      : '';
    const eb = p.eyebrow
      ? `<div style="padding-bottom:14px;"><span style="display:inline-block;background:rgba(255,255,255,0.18);color:${tc};font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;padding:6px 14px;border-radius:999px;">${esc(p.eyebrow)}</span></div>`
      : '';
    const pic = p.image
      ? `<div style="padding-top:26px;"><img src="${esc(safeUrl(p.image))}" alt="" style="display:block;max-width:100%;height:auto;border:0;margin:${al === 'center' ? '0 auto' : '0'};border-radius:12px;"></div>`
      : '';
    const em = p.emoji ? `<div style="font-size:${num(p.emojiSize, 64, 20, 120)}px;line-height:1.1;padding-bottom:14px;">${esc(p.emoji)}</div>` : '';
    return `<tr><td bgcolor="${bg}" align="${al}" style="${ff(s)}background-color:${bg};${img}padding:${pad(p, 48, 32)};text-align:${al};">${em}${eb}<div style="font-size:${num(p.titleSize, 34, 12, 80)}px;line-height:1.2;font-weight:700;color:${tc};">${inline(p.title, tc)}</div>${sub}${btn}${pic}</td></tr>`;
  },

  columns(p, s) {
    const items = (Array.isArray(p.items) ? p.items : []).slice(0, 4);
    if (!items.length) return '';
    const w = Math.floor(100 / items.length);
    const al = align(p.align);
    const fs = num(p.fontSize, 15, 10, 30);
    const tc = col(p.titleColor, s.textColor);
    const xc = col(p.textColor, s.textColor);
    const cells = items
      .map((it) => {
        const image = it.image
          ? `<img src="${esc(safeUrl(it.image))}" alt="" style="display:block;max-width:100%;height:auto;border:0;margin:${al === 'center' ? '0 auto' : '0'} 0 10px;">`
          : '';
        const emoji = it.emoji ? `<div style="font-size:32px;line-height:1.2;padding-bottom:8px;">${esc(it.emoji)}</div>` : '';
        const content = `${image}${emoji}<div style="font-size:${fs + 2}px;font-weight:700;color:${tc};padding-bottom:4px;">${inline(it.title, s.linkColor)}</div><div style="font-size:${fs}px;line-height:1.5;color:${xc};">${inline(it.text, s.linkColor)}</div>`;
        const cb = col(p.cardBg, '');
        const inner = cb
          ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${cb}" style="background:${cb};border:1px solid ${col(p.cardBorder, cb)};border-radius:${num(p.cardRadius, 12, 0, 40)}px;border-collapse:separate;"><tr><td style="padding:18px 14px;text-align:${al};">${content}</td></tr></table>`
          : content;
        return `<td class="col" width="${w}%" valign="top" style="width:${w}%;padding:8px;text-align:${al};">${inner}</td>`;
      })
      .join('');
    const bg = col(p.bg, '');
    return `<tr><td${bg ? ` bgcolor="${bg}"` : ''} style="${ff(s)}padding:${pad(p, 16, 24)};${bg ? `background:${bg};` : ''}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cells}</tr></table></td></tr>`;
  },

  coupon(p, s) {
    const border = col(p.borderColor, '#f59e0b');
    const bg = col(p.bg, '#fef3c7');
    const cc = col(p.codeColor, '#b45309');
    const note = p.note ? `<div style="font-size:13px;color:#6b7280;">${esc(p.note)}</div>` : '';
    return `<tr><td style="${ff(s)}padding:${pad(p, 16, 32)};text-align:center;"><div style="display:inline-block;background:${bg};border:2px dashed ${border};border-radius:10px;padding:18px 32px;"><div style="font-size:13px;letter-spacing:1px;color:#6b7280;">${esc(p.label)}</div><div style="font-size:30px;font-weight:700;letter-spacing:4px;color:${cc};padding:6px 0;">${esc(p.code)}</div>${note}</div></td></tr>`;
  },

  quote(p, s) {
    const author = p.author ? `<div style="font-size:14px;color:#6b7280;padding-top:8px;">${esc(p.author)}</div>` : '';
    return `<tr><td style="${ff(s)}padding:${pad(p, 16, 32)};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-left:4px solid ${col(p.accent, '#2563eb')};padding:4px 0 4px 16px;"><div style="font-size:${num(p.fontSize, 18, 10, 40)}px;line-height:1.6;font-style:italic;color:${col(p.color, s.textColor)};">${inline(p.text, s.linkColor)}</div>${author}</td></tr></table></td></tr>`;
  },

  table(p, s) {
    const rows = Array.isArray(p.rows) ? p.rows : [];
    if (!rows.length) return '';
    const border = col(p.border, '#e5e7eb');
    const fs = num(p.fontSize, 15, 10, 30);
    const lc = col(p.labelColor, '#6b7280');
    const vc = col(p.valueColor, s.textColor);
    const body = rows
      .map((r, i) => {
        const strong = p.boldLast && i === rows.length - 1;
        const last = i === rows.length - 1;
        const b = last ? '' : `border-bottom:1px solid ${border};`;
        return `<tr><td style="padding:10px 0;${b}font-size:${fs}px;color:${strong ? vc : lc};font-weight:${strong ? 700 : 400};">${inline(r.label, s.linkColor)}</td><td align="right" style="padding:10px 0;${b}font-size:${fs}px;color:${vc};text-align:right;font-weight:${strong ? 700 : 400};">${inline(r.value, s.linkColor)}</td></tr>`;
      })
      .join('');
    return `<tr><td style="${ff(s)}padding:${pad(p, 12, 32)};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${border};border-collapse:collapse;">${body}</table></td></tr>`;
  },

  social(p, s) {
    const c = col(p.color, '#2563eb');
    const links = (Array.isArray(p.links) ? p.links : [])
      .filter((l) => l && l.label)
      .map(
        (l) =>
          `<a href="${esc(safeUrl(l.href))}" target="_blank" style="display:inline-block;margin:4px;padding:7px 14px;border:1px solid ${c};border-radius:999px;color:${c};font-size:13px;text-decoration:none;">${esc(l.label)}</a>`,
      )
      .join('');
    if (!links) return '';
    return `<tr><td style="${ff(s)}padding:${pad(p, 12, 32)};text-align:${align(p.align)};">${links}</td></tr>`;
  },

  footer(p, s) {
    const c = col(p.color, '#9ca3af');
    return `<tr><td style="${ff(s)}padding:${pad(p, 20, 32)};text-align:${align(p.align)};font-size:${num(p.fontSize, 12, 8, 24)}px;line-height:1.6;color:${c};">${inline(p.text, c)}</td></tr>`;
  },


  header(p, s) {
    const accent = col(p.accent, '#2563eb');
    const tc = col(p.color, s.textColor);
    const bg = col(p.bg, '#ffffff');
    const center = p.align === 'center';
    const brand = p.logo
      ? `<img src="${esc(safeUrl(p.logo))}" alt="${esc(p.brand)}" height="34" style="display:block;height:34px;width:auto;border:0;${center ? 'margin:0 auto;' : ''}">`
      : `<table role="presentation" cellpadding="0" cellspacing="0" border="0"${center ? ' align="center"' : ''}><tr><td width="34" height="34" align="center" style="width:34px;height:34px;background:${accent};border-radius:9px;font-size:18px;line-height:34px;color:#ffffff;text-align:center;">${esc(p.emoji || '✉')}</td><td style="padding-left:10px;font-size:18px;font-weight:700;color:${tc};">${esc(p.brand)}</td></tr></table>`;
    const links = (Array.isArray(p.links) ? p.links : [])
      .filter((l) => l && l.label)
      .map((l) => `<a href="${esc(safeUrl(l.href))}" target="_blank" style="color:${tc};font-size:13px;text-decoration:none;${center ? 'margin:0 8px;' : 'margin-left:18px;'}">${esc(l.label)}</a>`)
      .join('');
    const line = p.line === false ? '' : 'border-bottom:1px solid #e5e7eb;';
    const body = center
      ? `<tr><td align="center" style="text-align:center;">${brand}${links ? `<div style="padding-top:10px;">${links}</div>` : ''}</td></tr>`
      : `<tr><td valign="middle">${brand}</td>${links ? `<td align="right" valign="middle" style="text-align:right;white-space:nowrap;">${links}</td>` : ''}</tr>`;
    return `<tr><td bgcolor="${bg}" style="${ff(s)}background:${bg};padding:${pad(p, 18, 32)};${line}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table></td></tr>`;
  },

  card(p, s) {
    const accent = col(p.accent, '#2563eb');
    const bg = col(p.bg, '#f8fafc');
    const bd = col(p.border, '#e2e8f0');
    const al = align(p.align);
    const eb = p.eyebrow ? eyebrowHtml(p.eyebrow, accent) : '';
    const title = p.title ? `<div style="font-size:21px;line-height:1.3;font-weight:700;color:${col(p.titleColor, s.textColor)};padding-bottom:8px;">${inline(p.title, s.linkColor)}</div>` : '';
    const text = p.text ? `<div style="font-size:15px;line-height:1.6;color:${s.textColor};">${inline(p.text, s.linkColor)}</div>` : '';
    const btn = p.buttonText
      ? `<div style="padding-top:18px;">${buttonHtml({ text: p.buttonText, href: p.buttonUrl, bg: accent, color: '#ffffff', radius: 8, fontSize: 15, py: 12, px: 24 })}</div>`
      : '';
    const bar = p.accentBar ? `border-left:5px solid ${accent};` : '';
    return `<tr><td style="padding:${pad(p, 12, 32)};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${bg}" style="background:${bg};border:1px solid ${bd};${bar}border-radius:${num(p.radius, 14, 0, 40)}px;border-collapse:separate;"><tr><td style="${ff(s)}padding:${num(p.innerPad, 24, 8, 60)}px;text-align:${al};">${eb}${title}${text}${btn}</td></tr></table></td></tr>`;
  },

  steps(p, s) {
    const items = (Array.isArray(p.items) ? p.items : []).slice(0, 8);
    if (!items.length) return '';
    const accent = col(p.accent, '#2563eb');
    const rows = items
      .map(
        (it, i) =>
          `<tr><td width="52" valign="top" style="width:52px;padding:8px 0;"><div style="width:36px;height:36px;line-height:36px;border-radius:50%;background:${accent};color:${col(p.numberColor, '#ffffff')};text-align:center;font-size:16px;font-weight:700;">${i + 1}</div></td><td valign="top" style="padding:8px 0 12px;"><div style="font-size:16px;font-weight:700;color:${col(p.titleColor, s.textColor)};padding-bottom:2px;">${inline(it.title, s.linkColor)}</div><div style="font-size:14px;line-height:1.55;color:${col(p.textColor, '#6b7280')};">${inline(it.text, s.linkColor)}</div></td></tr>`,
      )
      .join('');
    return `<tr><td style="${ff(s)}padding:${pad(p, 12, 32)};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table></td></tr>`;
  },

  stats(p, s) {
    const items = (Array.isArray(p.items) ? p.items : []).slice(0, 4);
    if (!items.length) return '';
    const w = Math.floor(100 / items.length);
    const bg = col(p.bg, '');
    const cells = items
      .map((it, i) => {
        const div = p.dividers && i > 0 ? 'border-left:1px solid #e5e7eb;' : '';
        return `<td class="col" width="${w}%" valign="top" align="center" style="width:${w}%;padding:10px 8px;text-align:center;${div}"><div style="font-size:30px;line-height:1.1;font-weight:700;color:${col(p.valueColor, '#2563eb')};">${esc(it.value)}</div><div style="font-size:13px;color:${col(p.labelColor, '#6b7280')};padding-top:4px;">${esc(it.label)}</div></td>`;
      })
      .join('');
    return `<tr><td${bg ? ` bgcolor="${bg}"` : ''} style="${ff(s)}padding:${pad(p, 20, 24)};${bg ? `background:${bg};` : ''}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${cells}</tr></table></td></tr>`;
  },

  testimonial(p, s) {
    const accent = col(p.accent, '#2563eb');
    const bg = col(p.bg, '#f8fafc');
    const name = String(p.name || '');
    const initials = name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '★';
    const avatar = p.avatar
      ? `<img src="${esc(safeUrl(p.avatar))}" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border-radius:50%;border:0;">`
      : `<div style="width:44px;height:44px;line-height:44px;border-radius:50%;background:${accent};color:#ffffff;text-align:center;font-size:16px;font-weight:700;">${esc(initials)}</div>`;
    const who = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;"><tr><td width="56" valign="middle">${avatar}</td><td valign="middle"><div style="font-size:15px;font-weight:700;color:${s.textColor};">${esc(name)}</div><div style="font-size:13px;color:#6b7280;">${esc(p.role)}</div></td></tr></table>`;
    return `<tr><td style="padding:${pad(p, 12, 32)};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${bg}" style="background:${bg};border:1px solid ${col(p.border, '#e2e8f0')};border-radius:${num(p.radius, 14, 0, 40)}px;border-collapse:separate;"><tr><td style="${ff(s)}padding:24px;">${p.stars ? stars('#f59e0b') : ''}<div style="font-size:17px;line-height:1.65;color:${s.textColor};">${inline(p.text, s.linkColor)}</div>${who}</td></tr></table></td></tr>`;
  },

  list(p, s) {
    const lines = String(p.items || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 30);
    if (!lines.length) return '';
    const fs = num(p.fontSize, 16, 10, 30);
    const rows = lines
      .map(
        (l) =>
          `<tr><td width="30" valign="top" style="width:30px;padding:5px 0;font-size:${fs}px;line-height:1.5;font-weight:700;color:${col(p.markerColor, '#16a34a')};">${esc(p.marker || '•')}</td><td valign="top" style="padding:5px 0;font-size:${fs}px;line-height:1.5;color:${col(p.color, s.textColor)};">${inline(l, s.linkColor)}</td></tr>`,
      )
      .join('');
    return `<tr><td style="${ff(s)}padding:${pad(p, 8, 32)};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table></td></tr>`;
  },

  icon(p, s, o) {
    const src = String(p.src || '').trim();
    if (!src) {
      return o.editor
        ? `<tr><td style="padding:${pad(p, 14, 32)};text-align:center;"><div style="display:inline-block;border:2px dashed #cbd5e1;border-radius:50%;width:56px;height:56px;line-height:56px;color:#94a3b8;font:13px Arial,sans-serif;">Icon</div></td></tr>`
        : '';
    }
    const size = num(p.size, 56, 16, 160);
    const bg = col(p.bg, '');
    const al = align(p.align);
    const inner = Math.round(size * 0.55);
    const img = bg
      ? `<img src="${esc(safeUrl(src))}" alt="${esc(p.alt)}" width="${inner}" height="${inner}" style="display:block;width:${inner}px;height:${inner}px;border:0;margin:0 auto;">`
      : `<img src="${esc(safeUrl(src))}" alt="${esc(p.alt)}" width="${size}" height="${size}" style="display:block;width:${size}px;height:${size}px;border:0;">`;
    const chip = bg
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${al}"><tr><td width="${size}" height="${size}" align="center" valign="middle" style="width:${size}px;height:${size}px;background:${bg};border-radius:${num(p.radius, 50, 0, 50)}%;text-align:center;">${img}</td></tr></table>`
      : `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="${al}"><tr><td>${img}</td></tr></table>`;
    const linked = p.link ? `<a href="${esc(safeUrl(p.link))}" target="_blank" style="text-decoration:none;">${chip}</a>` : chip;
    const label = p.label ? `<div style="clear:both;padding-top:10px;font-size:14px;font-weight:700;color:${col(p.labelColor, s.textColor)};text-align:${al};">${esc(p.label)}</div>` : '';
    return `<tr><td style="${ff(s)}padding:${pad(p, 14, 32)};text-align:${al};">${linked}${label}</td></tr>`;
  },

  signature(p, s) {
    const accent = col(p.accent, '#2563eb');
    const av = p.avatar
      ? `<td width="64" valign="top" style="padding-right:14px;"><img src="${esc(safeUrl(p.avatar))}" width="50" height="50" alt="" style="display:block;width:50px;height:50px;border-radius:50%;border:0;"></td>`
      : '';
    return `<tr><td style="${ff(s)}padding:${pad(p, 14, 32)};"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>${av}<td style="border-left:3px solid ${accent};padding-left:14px;"><div style="font-size:14px;color:#6b7280;">${esc(p.greeting)}</div><div style="font-size:17px;font-weight:700;color:${s.textColor};padding-top:2px;">${inline(p.name, s.linkColor)}</div><div style="font-size:13px;color:#6b7280;padding-top:2px;">${esc(p.role)}</div><div style="font-size:13px;color:${accent};padding-top:2px;">${esc(p.contact)}</div></td></tr></table></td></tr>`;
  },

  html(p) {
    return `<tr><td style="padding:${pad(p, 0, 0)};">${sanitizeHtml(p.code)}</td></tr>`;
  },
};

export function renderBlockRows(block, settings, opts = {}) {
  const fn = R[block?.type];
  if (!fn) return '';
  return fn(block.props || {}, normSettings(settings), opts);
}

// A single block wrapped in its own table, used by the editor canvas.
export function renderBlockHtml(block, settings, opts = {}) {
  const rows = renderBlockRows(block, settings, opts);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;">${rows}</table>`;
}

export function renderEmail(doc, opts = {}) {
  const s = normSettings(doc?.settings);
  const blocks = Array.isArray(doc?.blocks) ? doc.blocks : [];
  const rows = blocks.map((b) => renderBlockRows(b, s, {})).join('\n');
  const pre = s.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${s.bg};">${esc(s.preheader)}</div>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${esc(opts.title || '')}</title>
<style>
body{margin:0;padding:0;-webkit-text-size-adjust:100%;}
img{-ms-interpolation-mode:bicubic;}
@media only screen and (max-width:620px){
  .container{width:100% !important;}
  .col{display:block !important;width:100% !important;}
}
</style>
</head>
<body style="margin:0;padding:0;background:${s.bg};">
${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${s.bg}" style="background:${s.bg};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" class="container" width="${s.width}" cellpadding="0" cellspacing="0" border="0" bgcolor="${s.contentBg}" style="width:${s.width}px;max-width:100%;background:${s.contentBg};${s.radius ? `border-radius:${s.radius}px;overflow:hidden;border-collapse:separate;` : ''}">
${rows}
</table>
</td></tr>
</table>
</body>
</html>`;
}

/* ------------------------------ personalisation ------------------------------ */

// {{name}}, {{name|fallback}}, {{first name}} -> vars.first_name
export function fillVars(str, vars = {}, { escape = true } = {}) {
  return String(str ?? '').replace(/\{\{\s*([A-Za-z0-9_.\- ]+?)\s*(?:\|([^}]*))?\}\}/g, (_m, key, fb) => {
    const k = key.trim().toLowerCase().replace(/[\s.\-]+/g, '_');
    const v = vars[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return escape ? esc(v) : String(v);
    return fb === undefined ? '' : fb.trim();
  });
}
