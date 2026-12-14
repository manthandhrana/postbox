// Generates the 48 ready-made templates: templates/<category>/<slug>.json (+ _category.json per folder).
// Run:  npm run templates:generate
//
// Every template is a composition of the editor's own blocks (header, hero, cards, steps, stats ...), so each one
// opens in the design editor and can be changed completely. To add one: add an entry to TEMPLATES, pick a layout.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newBlock as B } from '../src/lib/renderEmail.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../templates');

const CATEGORIES = [
  { id: 'business', label: 'Business & Corporate', icon: '💼', order: 1, description: 'Meetings, proposals, invoices and client mail' },
  { id: 'marketing', label: 'Marketing & Promotion', icon: '📣', order: 2, description: 'Launches, webinars, trials and case studies' },
  { id: 'newsletter', label: 'Newsletters', icon: '📰', order: 3, description: 'Digests, roundups and founder letters' },
  { id: 'ecommerce', label: 'Offers & Shopping', icon: '🛍️', order: 4, description: 'Sales, carts, orders and shipping' },
  { id: 'events', label: 'Events & Invitations', icon: '🎟️', order: 5, description: 'Conferences, weddings, parties and meetups' },
  { id: 'festival', label: 'Festivals & Greetings', icon: '🪔', order: 6, description: 'Diwali, Holi, Eid, Christmas and more' },
  { id: 'education', label: 'Education & Careers', icon: '🎓', order: 7, description: 'Courses, admissions, hiring and interviews' },
  { id: 'welcome', label: 'Welcome & Notifications', icon: '👋', order: 8, description: 'Onboarding, verification, surveys and reminders' },
];

/* ---------------------------- colours & fonts ---------------------------- */
// c = main colour, d = dark shade, s = very light tint (cards), bg = page background
const THEMES = {
  indigo: { c: '#4f46e5', d: '#312e81', s: '#eef2ff', bg: '#e9ecff' },
  emerald: { c: '#059669', d: '#064e3b', s: '#ecfdf5', bg: '#e3f6ec' },
  rose: { c: '#e11d48', d: '#881337', s: '#fff1f2', bg: '#fde8ec' },
  amber: { c: '#d97706', d: '#78350f', s: '#fffbeb', bg: '#fdf1d6' },
  sky: { c: '#0284c7', d: '#0c4a6e', s: '#f0f9ff', bg: '#e0f1fb' },
  slate: { c: '#334155', d: '#0f172a', s: '#f1f5f9', bg: '#e6eaf0' },
  violet: { c: '#7c3aed', d: '#4c1d95', s: '#f5f3ff', bg: '#ece6fd' },
  orange: { c: '#ea580c', d: '#7c2d12', s: '#fff7ed', bg: '#fde9d6' },
  teal: { c: '#0d9488', d: '#134e4a', s: '#f0fdfa', bg: '#dff5f1' },
  pink: { c: '#db2777', d: '#831843', s: '#fdf2f8', bg: '#fbe3ef' },
  navy: { c: '#1e40af', d: '#172554', s: '#eff6ff', bg: '#e1e9fa' },
  gold: { c: '#b45309', d: '#451a03', s: '#fefce8', bg: '#f6ecd0' },
};
const SANS = 'Segoe UI, Roboto, Helvetica, Arial, sans-serif';
const SERIF = 'Georgia, Times New Roman, serif';

const tint = (hex, amount) => {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c) => Math.round(c + (255 - c) * amount);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => mix(x).toString(16).padStart(2, '0')).join('')}`;
};

/* ---------------------------- building blocks ---------------------------- */
const FOOT = 'You are receiving this email because you are in our contact list.\nReply with "unsubscribe" to stop receiving emails.\n{{sender|Your Company}} · Your address, City, India';
const LINKS = [{ label: 'Website', href: 'https://' }, { label: 'Contact', href: 'https://' }];
const HI = 'Hi {{name|there}},';
const WHITE_SOFT = 'rgba(255,255,255,0.86)';

const P = {
  header: (d, t, o = {}) =>
    B('header', { brand: d.brand || 'Your Brand', emoji: d.logo || '✉️', accent: t.c, links: o.links ?? LINKS, align: o.align || 'left', line: o.line ?? true }),
  hero: (d, t, o = {}) =>
    B('hero', {
      emoji: o.emoji || '', eyebrow: d.eyebrow || '', title: d.title, subtitle: d.sub || '',
      bg: o.dark ? t.d : t.c, titleColor: '#ffffff', subColor: WHITE_SOFT,
      buttonText: o.noBtn ? '' : d.cta?.[0] || '', buttonUrl: d.cta?.[1] || 'https://', buttonBg: '#ffffff', buttonColor: o.dark ? t.d : t.c,
      padY: o.padY || 56, titleSize: o.titleSize || 34, align: o.align || 'center',
    }),
  body: (d, o = {}) =>
    B('text', {
      text: [d.hi === null ? null : d.hi || HI, ...(d.body || [])].filter(Boolean).join('\n\n'),
      padY: o.padY ?? 14, fontSize: o.fontSize || 16, align: o.align || 'left', lineHeight: 1.7,
    }),
  title: (d, t, o = {}) => B('heading', { eyebrow: d.eyebrow || '', eyebrowColor: t.c, text: d.title, align: o.align || 'left', fontSize: o.size || 30, color: t.d, padY: o.padY ?? 22 }),
  features: (d, t) =>
    d.features?.length
      ? B('columns', {
          items: d.features.map(([emoji, title, text]) => ({ emoji, image: '', title, text })),
          cardBg: t.s, cardBorder: tint(t.c, 0.82), titleColor: t.d, textColor: '#4b5563', fontSize: 14, padY: 14,
        })
      : null,
  steps: (d, t) => (d.steps?.length ? B('steps', { items: d.steps.map(([title, text]) => ({ title, text })), accent: t.c, titleColor: t.d, padY: 10 }) : null),
  stats: (d, t) => (d.stats?.length ? B('stats', { items: d.stats.map(([value, label]) => ({ value, label })), valueColor: t.c, bg: t.s, padY: 26 }) : null),
  table: (d, t) =>
    d.table?.length ? B('table', { rows: d.table.map(([label, value]) => ({ label, value })), border: tint(t.c, 0.8), boldLast: !!d.boldLast, padY: 14 }) : null,
  list: (d, t, o = {}) => (d.list?.length ? B('list', { items: d.list.join('\n'), markerColor: t.c, marker: o.marker || '✓', padY: 8 }) : null),
  card: (d, t) =>
    d.card
      ? B('card', {
          eyebrow: d.card.eyebrow || '', title: d.card.title, text: d.card.text, buttonText: d.card.btn?.[0] || '', buttonUrl: d.card.btn?.[1] || 'https://',
          accent: t.c, bg: t.s, border: tint(t.c, 0.8), accentBar: true, titleColor: t.d,
        })
      : null,
  // simple pull-quote for greetings (no stars / avatar)
  pull: (d, t) => (d.quote ? B('quote', { text: d.quote[0], author: [d.quote[1], d.quote[2]].filter(Boolean).join(' · '), accent: t.c, fontSize: 19 }) : null),
  quote: (d, t) =>
    d.quote ? B('testimonial', { text: d.quote[0], name: d.quote[1], role: d.quote[2], accent: t.c, bg: t.s, border: tint(t.c, 0.8) }) : null,
  coupon: (d, t) => (d.code ? B('coupon', { label: d.code[0], code: d.code[1], note: d.code[2], bg: t.s, borderColor: t.c, codeColor: t.d }) : null),
  button: (d, t, o = {}) => (d.cta ? B('button', { text: d.cta[0], href: d.cta[1], bg: t.c, padY: 22, align: o.align || 'center', radius: 10 }) : null),
  sign: (d, t) =>
    B('signature', { greeting: d.signoff || 'Warm regards,', name: '{{sender|Your Name}}', role: d.role || 'Your role · Your company', contact: d.contact || 'you@example.com · +91 00000 00000', accent: t.c }),
  divider: (t) => B('divider', { color: tint(t.c, 0.8), padY: 10 }),
  spacer: (h = 12) => B('spacer', { height: h }),
  footer: (d) => B('footer', { text: d.foot || FOOT, bg: '#f8fafc', padY: 26 }),
};

/* ---------------------------- layouts ---------------------------- */
const LAYOUTS = {
  // big coloured hero, intro text, three feature cards, optional testimonial
  heroFeatures: (d, t, o) => [P.header(d, t), P.hero(d, t, o), P.body(d), P.features(d, t), P.spacer(), P.quote(d, t), P.card(d, t), P.sign(d, t), P.footer(d)],
  // editorial: big left-aligned headline, card callout, list, button
  editorial: (d, t) => [P.header(d, t, { align: 'center' }), P.title(d, t), P.body(d), P.card(d, t), P.list(d, t), P.button(d, t), P.sign(d, t), P.footer(d)],
  // numbers first: slim hero then stat strip
  stats: (d, t, o) => [P.header(d, t), P.hero(d, t, { ...o, padY: 44, noBtn: true }), P.stats(d, t), P.body(d), P.steps(d, t), P.list(d, t), P.quote(d, t), P.button(d, t), P.sign(d, t), P.footer(d)],
  // promotion: loud hero, coupon, product cards
  offer: (d, t, o) => [P.header(d, t), P.hero(d, t, { ...o, titleSize: 40, padY: 58 }), P.spacer(8), P.coupon(d, t), P.body(d), P.features(d, t), P.button(d, t), P.footer(d)],
  // transactional: clear title, summary table, timeline
  receipt: (d, t) => [P.header(d, t), P.title(d, t), P.body(d), P.table(d, t), P.steps(d, t), P.card(d, t), P.button(d, t), P.footer(d)],
  // personal letter: quiet header, text, signature
  letter: (d, t) => [P.header(d, t, { links: [] }), P.title(d, t, { size: 26 }), P.body(d), P.card(d, t), P.list(d, t), P.quote(d, t), P.button(d, t, { align: 'left' }), P.sign(d, t), P.footer(d)],
  // invitation: centred header, hero, details table, agenda
  invite: (d, t, o) => [P.header(d, t, { align: 'center', links: [] }), P.hero(d, t, { ...o, noBtn: true }), P.body(d), P.table(d, t), P.list(d, t, { marker: '→' }), P.stats(d, t), P.features(d, t), P.button(d, t), P.footer(d)],
  // onboarding: hero, numbered steps, help card
  steps: (d, t, o) => [P.header(d, t), P.hero(d, t, o), P.body(d), P.steps(d, t), P.features(d, t), P.card(d, t), P.sign(d, t), P.footer(d)],
  // digest: stacked story cards
  digest: (d, t) => [P.header(d, t), P.title(d, t, { size: 28 }), P.body(d), P.card({ card: d.cards?.[0] }, t), P.card({ card: d.cards?.[1] }, t), P.card({ card: d.cards?.[2] }, t), P.list(d, t, { marker: '•' }), P.button(d, t), P.sign(d, t), P.footer(d)],
  // greeting: emoji hero, centred wishes
  festive: (d, t, o) => [
    P.hero(d, t, { ...o, emoji: d.emoji, noBtn: true, padY: 64, titleSize: 38 }),
    P.body(d, { align: 'center', fontSize: 17, padY: 20 }),
    P.pull(d, t), P.list(d, t), P.button(d, t),
    B('text', { text: `${d.signoff || 'With warm wishes,'}\n**{{sender|Your Name}}**`, align: 'center', padY: 20 }),
    P.footer(d),
  ],
  // single focused card: verification, survey, reminder
  card: (d, t) => [P.header(d, t, { align: 'center', links: [] }), P.title(d, t, { align: 'center', size: 28, padY: 26 }), P.body(d, { align: 'center' }), P.button(d, t), P.table(d, t), P.card(d, t), P.footer(d)],
};

/* ---------------------------- the 48 templates ---------------------------- */
// [category, slug, name, description, theme, layout, data, options]
const D = (category, slug, name, description, theme, layout, d, opts = {}) => ({ category, slug, name, description, theme, layout, d, opts });
const TEMPLATES = [
  /* ===== Business & Corporate ===== */
  D('business', 'meeting-invitation', 'Meeting invitation', 'Invite a client or team to a meeting with agenda', 'navy', 'invite', {
    eyebrow: 'Meeting invitation', title: 'Let’s align on the next quarter', sub: 'Thirty focused minutes to agree on priorities and owners',
    body: ['I would like to invite you to a short planning meeting. Please find the details below and confirm if the time works for you.'],
    table: [['Date', 'Tuesday, 16 December'], ['Time', '11:00 AM – 11:30 AM IST'], ['Where', 'Google Meet / Office boardroom']],
    list: ['Review of last quarter results', 'Priorities and owners for next quarter', 'Open questions and next steps'],
    cta: ['Confirm attendance', 'https://'],
  }, { dark: true }),
  D('business', 'business-proposal', 'Business proposal', 'Send a clear proposal with scope, steps and price', 'slate', 'letter', {
    eyebrow: 'Proposal', title: 'A proposal for {{company|your team}}',
    body: ['Thank you for taking the time to speak with us. As discussed, here is a summary of how we would approach the project.'],
    card: { eyebrow: 'Investment', title: '₹1,85,000 fixed price', text: 'Includes design, development, testing and 30 days of support after launch. Payment in three milestones.', btn: ['Review full proposal', 'https://'] },
    list: ['Discovery and planning: week 1', 'Design and build: weeks 2–5', 'Testing and launch: week 6'],
    cta: ['Accept proposal', 'https://'], role: 'Business Development', foot: FOOT,
  }),
  D('business', 'invoice-reminder', 'Payment reminder', 'A polite reminder with invoice details', 'amber', 'receipt', {
    eyebrow: 'Payment reminder', title: 'Invoice INV-1042 is due soon',
    body: ['This is a friendly reminder that the invoice below is due on **15 December**. If you have already paid, please ignore this message.'],
    table: [['Invoice number', 'INV-1042'], ['Issue date', '1 December 2026'], ['Due date', '15 December 2026'], ['Amount due', '₹24,500']], boldLast: true,
    card: { eyebrow: 'Need help?', title: 'Questions about this invoice?', text: 'Reply to this email and our accounts team will get back to you within one working day.' },
    cta: ['Pay now', 'https://'],
  }),
  D('business', 'follow-up', 'Follow-up after a call', 'Recap a conversation and propose next steps', 'indigo', 'letter', {
    eyebrow: 'Following up', title: 'Great speaking with you today',
    body: ['Thank you for your time earlier. I wanted to summarise what we discussed so we are on the same page.'],
    list: ['You are looking to cut manual reporting time', 'We will share a short demo and sample report', 'Decision expected by the end of the month'],
    cta: ['Book a follow-up call', 'https://'], role: 'Account Manager',
  }),
  D('business', 'company-announcement', 'Company announcement', 'Share important news with numbers that matter', 'navy', 'stats', {
    eyebrow: 'Company update', title: 'A big step forward for all of us', sub: 'What changed this year, in a few numbers',
    stats: [['3×', 'Team growth'], ['12', 'New cities'], ['98%', 'Customer rating']],
    body: ['None of this would have been possible without you. Here is what it means for the months ahead.'],
    list: ['New regional offices open in January', 'Extended support hours for every customer', 'More product updates, shipped faster'],
    cta: ['Read the full story', 'https://'],
  }, { dark: true }),
  D('business', 'client-thank-you', 'Client thank you', 'Show appreciation after finishing a project', 'emerald', 'heroFeatures', {
    eyebrow: 'Thank you', title: 'It was a pleasure working with you', sub: 'Your trust means a lot to our whole team',
    body: ['Now that the project is complete, we wanted to say a heartfelt thank you. It was a real pleasure to build this together.'],
    features: [['🤝', 'Stay in touch', 'We are always one message away.'], ['🛠️', 'Free support', '30 days of help after launch.'], ['⭐', 'Share feedback', 'Tell us what we can improve.']],
    quote: ['Professional, fast and a joy to work with. We would hire them again without hesitation.', 'Priya Sharma', 'Founder, Example Co.'],
    cta: ['Share your feedback', 'https://'],
  }),

  /* ===== Marketing & Promotion ===== */
  D('marketing', 'product-launch', 'Product launch', 'Announce a new product with three highlights', 'violet', 'heroFeatures', {
    eyebrow: 'Now available', title: 'Meet the all-new Studio 2.0', sub: 'Faster, simpler and built around how you actually work',
    body: ['We have spent the last year listening to you. Today we are proud to share what we built.'],
    features: [['⚡', 'Twice as fast', 'Open projects in seconds.'], ['🎨', 'Beautiful tools', 'A cleaner, calmer workspace.'], ['🔒', 'Private by design', 'Your data stays yours.']],
    quote: ['The new version saves our team hours every single week.', 'Rahul Verma', 'Product Lead, Acme'],
    cta: ['See what’s new', 'https://'],
  }),
  D('marketing', 'webinar-invitation', 'Webinar invitation', 'Invite people to a live session with agenda', 'sky', 'invite', {
    eyebrow: 'Free live webinar', title: 'Grow your business with email marketing', sub: 'A 45-minute practical session with live Q&A',
    body: ['Join us for a hands-on session where we share the exact playbook we use. Seats are limited, so reserve yours today.'],
    table: [['Date', 'Thursday, 18 December'], ['Time', '4:00 PM IST'], ['Where', 'Live on Zoom']],
    list: ['Building a list people want to join', 'Writing subject lines that get opened', 'Measuring what actually matters'],
    cta: ['Save my seat', 'https://'],
  }),
  D('marketing', 'free-trial', 'Free trial onboarding', 'Help trial users get value in three steps', 'indigo', 'steps', {
    eyebrow: 'Your free trial', title: 'Your 14-day trial has started', sub: 'Three steps to see results this week',
    body: ['Welcome! Your trial is active and every feature is unlocked. Here is the fastest way to get value.'],
    steps: [['Add your first project', 'Import your data or start from a template.'], ['Invite your team', 'Collaboration is free during the trial.'], ['Set up your first report', 'See your numbers in one place.']],
    card: { eyebrow: 'We are here', title: 'Want a guided walkthrough?', text: 'Book a free 15-minute call and we will set everything up with you.', btn: ['Book a call', 'https://'] },
    cta: ['Open my account', 'https://'],
  }),
  D('marketing', 'case-study', 'Customer case study', 'Tell a success story with results', 'teal', 'stats', {
    eyebrow: 'Customer story', title: 'How Greenleaf grew sales by 140%', sub: 'A small team, a clear plan and the right tools',
    stats: [['140%', 'Sales growth'], ['6 wks', 'Time to results'], ['4.9/5', 'Customer rating']],
    body: ['Greenleaf is a family-run store with a big ambition. Here is how they turned a handful of customers into a loyal community.'],
    quote: ['We stopped guessing and started growing. It changed how we run the business.', 'Anita Desai', 'Owner, Greenleaf'],
    cta: ['Read the full story', 'https://'],
  }),
  D('marketing', 'feature-update', 'What’s new', 'Share product updates in a clear list', 'violet', 'editorial', {
    eyebrow: 'Product update', title: 'Five improvements you asked for',
    body: ['Thanks to your feedback, this month’s release is packed with the things you have been waiting for.'],
    card: { eyebrow: 'Highlight', title: 'Dark mode is finally here', text: 'Switch between light and dark from your settings. It is easier on the eyes at night.', btn: ['Try dark mode', 'https://'] },
    list: ['Faster search across all projects', 'Bulk actions on tables', 'Export to PDF and Excel', 'Improved mobile layout'],
    cta: ['See all updates', 'https://'], role: 'Product Team',
  }),
  D('marketing', 'we-miss-you', 'Win-back offer', 'Re-engage customers who have gone quiet', 'rose', 'offer', {
    eyebrow: 'We miss you', title: 'Come back for 25% off', sub: 'It has been a while. Here is a thank-you for being part of our story.',
    code: ['Use code', 'WELCOME25', 'Valid for 7 days on your next order'],
    body: ['A lot has changed since your last visit. We would love to show you what is new.'],
    features: [['🆕', 'New collection', 'Fresh arrivals every week.'], ['🚚', 'Faster delivery', 'Most orders arrive in 2–3 days.'], ['💬', 'Better support', 'Real people, quick replies.']],
    cta: ['Shop with 25% off', 'https://'],
  }),

  /* ===== Newsletters ===== */
  D('newsletter', 'weekly-digest', 'Weekly digest', 'Three stories and a quick-reads list', 'slate', 'digest', {
    eyebrow: 'This week', title: 'The Weekly: what you may have missed',
    body: ['Here are the three stories worth your time this week, plus a few quick reads.'],
    cards: [
      { eyebrow: 'Feature', title: 'Why small teams ship faster', text: 'Fewer meetings, clearer ownership and smaller releases. Here is what we learned.', btn: ['Read story', 'https://'] },
      { eyebrow: 'How-to', title: 'A simple weekly planning ritual', text: 'Ten minutes every Monday can save you hours. Steal our template.', btn: ['Read story', 'https://'] },
      { eyebrow: 'Interview', title: 'Building in public: 12 months in', text: 'A founder shares honest numbers, mistakes and what comes next.', btn: ['Read story', 'https://'] },
    ],
    list: ['Five tools worth trying this month', 'A free guide to better presentations', 'Podcast: the future of work'], cta: ['Visit the blog', 'https://'],
  }),
  D('newsletter', 'monthly-roundup', 'Monthly roundup', 'A month in numbers with highlights', 'indigo', 'stats', {
    eyebrow: 'November roundup', title: 'Your month in review', sub: 'The numbers and moments that mattered',
    stats: [['2,480', 'New members'], ['36', 'Articles published'], ['92%', 'Happy readers']],
    body: ['November was a big month for our community. A few highlights before you go.'],
    steps: [['Community meetup in Mumbai', 'Over 200 members joined us in person.'], ['New learning hub launched', 'Free guides for every level.'], ['Reader awards announced', 'Congratulations to all winners.']],
    cta: ['Read the full roundup', 'https://'],
  }),
  D('newsletter', 'founders-letter', 'Founder’s letter', 'A personal, text-first letter from the founder', 'gold', 'letter', {
    eyebrow: 'A note from the founder', title: 'Looking back, looking ahead',
    body: ['Another year is almost behind us, and I wanted to write to you personally.', 'We started with a simple idea and a very small team. Today, thousands of people trust us every day, and that responsibility keeps us honest.', 'Next year we will focus on three things: quality, speed and listening harder. Thank you for being here.'],
    quote: ['Our customers are not just users, they are the reason we exist.', 'Ananya Rao', 'Founder & CEO'],
    cta: ['Share your thoughts', 'https://'], role: 'Founder & CEO', signoff: 'Gratefully,',
  }, { serif: true }),
  D('newsletter', 'tips-and-tricks', 'Tips & tricks', 'Teach one useful skill in three steps', 'teal', 'steps', {
    eyebrow: 'Quick tips', title: 'Work smarter in 10 minutes', sub: 'Three habits that save hours every week',
    body: ['You do not need a new tool to be more productive. Start with these three simple habits.'],
    steps: [['Plan tomorrow tonight', 'Write your top three tasks before you log off.'], ['Batch your messages', 'Check email at fixed times, not all day.'], ['Protect one focus hour', 'Silence notifications and do your hardest task first.']],
    card: { eyebrow: 'Pro tip', title: 'Try the two-minute rule', text: 'If a task takes less than two minutes, do it now instead of adding it to your list.' },
    cta: ['Get the free cheat sheet', 'https://'],
  }),
  D('newsletter', 'product-updates', 'Product changelog', 'Release notes that are pleasant to read', 'navy', 'heroFeatures', {
    eyebrow: 'Release 4.2', title: 'What’s new this month', sub: 'Small changes that make a big difference',
    body: ['We shipped a lot this month. These are the three updates we are most excited about.'],
    features: [['📊', 'Better reports', 'Cleaner charts and exports.'], ['🔔', 'Smart alerts', 'Only the notifications that matter.'], ['⚙️', 'Faster sync', 'Updates appear instantly.']],
    card: { eyebrow: 'Coming soon', title: 'Mobile app beta', text: 'We are opening the beta to a few hundred users next month. Reply to this email to join the waitlist.' },
    cta: ['View full changelog', 'https://'],
  }, { dark: true }),
  D('newsletter', 'curated-reads', 'Curated reads', 'Hand-picked links with short notes', 'rose', 'digest', {
    eyebrow: 'Curated for you', title: 'Five things worth reading',
    body: ['Hand-picked by our editors this week. Grab a coffee and enjoy.'],
    cards: [
      { eyebrow: '01 · Design', title: 'The quiet power of whitespace', text: 'Why leaving things out is the hardest and best design decision.', btn: ['Read', 'https://'] },
      { eyebrow: '02 · Business', title: 'Pricing lessons from 100 startups', text: 'Patterns that appeared again and again in the data.', btn: ['Read', 'https://'] },
      { eyebrow: '03 · Life', title: 'How to read more in 2027', text: 'A practical, no-guilt approach to building a reading habit.', btn: ['Read', 'https://'] },
    ],
    list: ['A podcast we are listening to', 'A tool we use every day'], cta: ['See all reads', 'https://'],
  }),

  /* ===== Offers & Shopping ===== */
  D('ecommerce', 'flash-sale', 'Flash sale', 'A loud, urgent sale with a coupon', 'rose', 'offer', {
    eyebrow: '24 hours only', title: 'Flash Sale: up to 50% off', sub: 'Our biggest discounts of the season, ending tonight',
    code: ['Extra 10% with code', 'FLASH10', 'Valid until midnight today'],
    body: ['The wait is over. Hundreds of your favourites are now at their lowest prices of the year.'],
    features: [['👗', 'Fashion', 'Up to 50% off'], ['🏠', 'Home', 'Up to 40% off'], ['📱', 'Gadgets', 'Up to 30% off']],
    cta: ['Shop the sale', 'https://'],
  }, { dark: true }),
  D('ecommerce', 'order-confirmation', 'Order confirmation', 'Confirm an order with summary and timeline', 'emerald', 'receipt', {
    eyebrow: 'Order confirmed', title: 'Thank you, your order is placed ✅',
    body: ['We have received your order and are getting it ready. You will get another email as soon as it ships.'],
    table: [['Order number', '#A-20931'], ['Items', '2'], ['Delivery by', 'Friday, 12 December'], ['Total paid', '₹3,499']], boldLast: true,
    steps: [['Order placed', 'We have your order.'], ['Packed and shipped', 'You will get tracking details.'], ['Delivered', 'Enjoy! Returns are free for 7 days.']],
    cta: ['View my order', 'https://'],
  }),
  D('ecommerce', 'shipping-update', 'Shipping update', 'Tell customers their parcel is on the way', 'sky', 'receipt', {
    eyebrow: 'On its way', title: 'Your order has shipped 🚚',
    body: ['Good news! Your package left our warehouse and is on its way to you.'],
    table: [['Carrier', 'Blue Express'], ['Tracking number', 'BX 4829 1193'], ['Estimated delivery', 'Thursday, 11 December']], boldLast: true,
    steps: [['Shipped', 'Left our warehouse today.'], ['Out for delivery', 'The courier will call before arriving.'], ['Delivered', 'Please keep your phone handy.']],
    cta: ['Track my package', 'https://'],
  }),
  D('ecommerce', 'abandoned-cart', 'Abandoned cart', 'Gently remind shoppers of items left behind', 'amber', 'offer', {
    eyebrow: 'Still thinking?', title: 'You left something behind 🛒', sub: 'Your cart is saved and waiting for you',
    code: ['Complete your order and save', 'COMEBACK5', '5% off, valid for 48 hours'],
    body: ['The items in your cart are still available, but we cannot hold them for long.'],
    features: [['🚚', 'Free delivery', 'On orders above ₹999'], ['↩️', 'Easy returns', '7-day no-questions policy'], ['🔒', 'Secure payment', 'UPI, cards and wallets']],
    cta: ['Return to my cart', 'https://'],
  }),
  D('ecommerce', 'review-request', 'Review request', 'Ask for a review after delivery', 'orange', 'card', {
    title: 'How did we do, {{name|friend}}?',
    body: ['Your order should have reached you by now. We would love to hear what you think. It takes less than a minute and helps other shoppers.'],
    cta: ['⭐  Write a review', 'https://'],
    card: { eyebrow: 'Thank you', title: 'Every review makes us better', text: 'We read every single one and use your feedback to improve our products.' },
  }),
  D('ecommerce', 'new-arrivals', 'New arrivals', 'Show off a fresh collection', 'pink', 'heroFeatures', {
    eyebrow: 'Just landed', title: 'The new season collection', sub: 'Fresh styles, fresh colours, just for you',
    body: ['Our latest collection is finally here. Be the first to explore the pieces everyone will be talking about.'],
    features: [['👚', 'Everyday', 'Soft, easy-to-wear basics.'], ['✨', 'Festive', 'Statement pieces for celebrations.'], ['🎒', 'Accessories', 'Finish every look.']],
    cta: ['Explore the collection', 'https://'],
  }),

  /* ===== Events & Invitations ===== */
  D('events', 'conference-invitation', 'Conference invitation', 'Invite people to a multi-speaker event', 'navy', 'invite', {
    eyebrow: 'Annual summit 2027', title: 'Future of Work Summit', sub: 'Two days. 40 speakers. One big conversation.',
    body: ['You are invited to join leaders, founders and builders for two days of talks, workshops and networking.'],
    table: [['Dates', '20–21 January 2027'], ['Venue', 'Convention Centre, Mumbai'], ['Tickets', 'Early bird until 31 December']],
    stats: [['40', 'Speakers'], ['1,200', 'Attendees'], ['2', 'Days']],
    cta: ['Register now', 'https://'],
  }, { dark: true }),
  D('events', 'workshop-registration', 'Workshop registration', 'Open registrations for a hands-on workshop', 'teal', 'invite', {
    eyebrow: 'Hands-on workshop', title: 'Design your first product in a day', sub: 'Small group. Real project. Take it home.',
    body: ['Learn by building. In this one-day workshop you will go from idea to a clickable prototype with guidance from industry mentors.'],
    table: [['Date', 'Saturday, 10 January'], ['Time', '10:00 AM – 5:00 PM'], ['Seats', 'Only 25, first come first served']],
    list: ['Understand your user in one hour', 'Sketch and test three ideas', 'Build and present your prototype'],
    cta: ['Reserve my seat', 'https://'],
  }),
  D('events', 'wedding-invitation', 'Wedding invitation', 'An elegant invitation with date and venue', 'rose', 'invite', {
    eyebrow: 'Together with their families', title: 'Aarav & Meera', sub: 'request the pleasure of your company at their wedding',
    hi: 'Dear {{name|friend}},',
    body: ['With joy in our hearts we invite you to celebrate our wedding. Your presence and blessings will make the day truly special.'],
    table: [['Date', 'Sunday, 8 February 2027'], ['Time', '6:30 PM onwards'], ['Venue', 'The Grand Lawn, Jaipur']],
    cta: ['RSVP', 'https://'],
  }, { serif: true, dark: true }),
  D('events', 'birthday-party', 'Birthday party invitation', 'A fun invitation for a birthday', 'pink', 'invite', {
    eyebrow: 'You’re invited!', title: 'Riya is turning 10! 🎉', sub: 'Come celebrate with cake, games and lots of fun',
    body: ['Please join us for a birthday party. We would love to have you there.'],
    table: [['Date', 'Saturday, 20 December'], ['Time', '4:00 PM – 7:00 PM'], ['Where', 'Sunshine Banquet Hall']],
    list: ['Games and activities', 'Cake cutting at 5:30 PM', 'Return gifts for all friends'],
    cta: ['Yes, I’ll be there', 'https://'],
  }),
  D('events', 'networking-meetup', 'Networking meetup', 'Invite your community to an evening meetup', 'indigo', 'invite', {
    eyebrow: 'Community meetup', title: 'Founders & Builders Evening', sub: 'Meet people who are building things you care about',
    body: ['Join us for an informal evening of short talks and great conversations. Snacks and drinks are on us.'],
    table: [['Date', 'Friday, 19 December'], ['Time', '6:00 PM – 9:00 PM'], ['Venue', 'Co-working hub, Bengaluru']],
    list: ['Three lightning talks', 'Open networking', 'Demo corner for your project'],
    cta: ['Join the meetup', 'https://'],
  }),
  D('events', 'save-the-date', 'Save the date', 'An early heads-up for an upcoming event', 'gold', 'invite', {
    eyebrow: 'Save the date', title: '12 March 2027', sub: 'Our annual customer celebration is back',
    body: ['Please mark your calendar. A formal invitation with all the details will follow soon.'],
    features: [['🎤', 'Talks', 'Inspiring speakers'], ['🍽️', 'Dinner', 'An evening to remember'], ['🎁', 'Surprises', 'Gifts for every guest']],
    cta: ['Add to calendar', 'https://'],
  }, { serif: true, dark: true }),

  /* ===== Festivals & Greetings ===== */
  D('festival', 'diwali', 'Diwali greetings', 'Warm wishes for the festival of lights', 'orange', 'festive', {
    emoji: '🪔', eyebrow: 'Shubh Deepavali', title: 'Happy Diwali!', sub: 'May the festival of lights fill your life with joy',
    body: ['May the lamps of Diwali brighten your home and your heart. Wishing you and your family happiness, prosperity and good health.', 'Thank you for being a valued part of our journey this year.'],
    quote: ['Light a lamp of hope, joy and togetherness.', 'Team {{sender|Your Company}}', 'With love'],
  }, { serif: true, dark: true }),
  D('festival', 'new-year', 'New Year wishes', 'Welcome the new year with gratitude', 'navy', 'festive', {
    emoji: '🎆', eyebrow: 'Welcome 2027', title: 'Happy New Year!', sub: 'Here is to new beginnings and big dreams',
    body: ['As the year comes to a close, we want to say thank you. You made this year special for all of us.', 'May the new year bring you health, happiness and success in everything you do.'],
    list: ['More time for what matters', 'Big goals, achieved step by step', 'Good health for you and your family'],
  }, { dark: true }),
  D('festival', 'christmas', 'Christmas greetings', 'Season’s greetings for customers and friends', 'emerald', 'festive', {
    emoji: '🎄', eyebrow: 'Season’s greetings', title: 'Merry Christmas!', sub: 'Wishing you peace, love and joy',
    body: ['This Christmas, we are thankful for you. May your home be filled with warmth, laughter and the people you love most.'],
    quote: ['Christmas is not a time or a season, but a state of mind.', 'Calvin Coolidge', ''],
    signoff: 'Merry Christmas from all of us,',
  }, { serif: true }),
  D('festival', 'eid-mubarak', 'Eid Mubarak', 'Heartfelt Eid wishes', 'teal', 'festive', {
    emoji: '🌙', eyebrow: 'Eid Mubarak', title: 'Eid Mubarak!', sub: 'May this blessed day bring you peace and happiness',
    body: ['On this joyous occasion, we wish you and your loved ones a very happy Eid. May Allah accept your prayers and fill your life with blessings.'],
    signoff: 'Eid Mubarak,',
  }, { serif: true, dark: true }),
  D('festival', 'holi', 'Happy Holi', 'A colourful greeting for Holi', 'pink', 'festive', {
    emoji: '🎨', eyebrow: 'Festival of colours', title: 'Happy Holi!', sub: 'May your life be as colourful as the festival',
    body: ['Let the colours of Holi spread happiness and love in your life. Wishing you and your family a safe, joyful and colourful celebration.'],
    list: ['Play safe with skin-friendly colours', 'Share sweets and smiles', 'Forgive, forget and celebrate'],
  }),
  D('festival', 'dussehra', 'Happy Dussehra', 'Wishes for the victory of good over evil', 'gold', 'festive', {
    emoji: '🏹', eyebrow: 'Vijayadashami', title: 'Happy Dussehra!', sub: 'May good always triumph over evil',
    body: ['On this auspicious day, we wish you strength, courage and success in everything you do. May the spirit of Dussehra bring happiness to your home.'],
  }, { serif: true, dark: true }),

  /* ===== Education & Careers ===== */
  D('education', 'course-launch', 'Course launch', 'Announce a new course with benefits', 'indigo', 'heroFeatures', {
    eyebrow: 'New course', title: 'Learn Data Analytics from scratch', sub: '8 weeks · live mentors · job-ready projects',
    body: ['Our newest course is open for enrolment. Whether you are a beginner or switching careers, we will guide you step by step.'],
    features: [['👩‍🏫', 'Live mentors', 'Weekly doubt-clearing sessions.'], ['🧪', 'Real projects', 'Build a portfolio you can show.'], ['🎓', 'Certificate', 'Recognised by hiring partners.']],
    quote: ['I got my first analyst job two months after finishing the course.', 'Sneha K.', 'Alumna'],
    cta: ['Enrol now', 'https://'],
  }),
  D('education', 'admissions-open', 'Admissions open', 'Invite applications with key facts', 'navy', 'stats', {
    eyebrow: 'Admissions 2027', title: 'Applications are now open', sub: 'Begin your journey with us',
    stats: [['25+', 'Programmes'], ['95%', 'Placement'], ['40:1', 'Student-teacher ratio']],
    body: ['We are inviting applications for the new academic year. Seats are limited and are filled on a first-come basis.'],
    steps: [['Apply online', 'Fill the form in 10 minutes.'], ['Entrance and interview', 'Scheduled within two weeks.'], ['Confirm your seat', 'Pay the fee and get your offer letter.']],
    cta: ['Apply now', 'https://'],
  }, { dark: true }),
  D('education', 'scholarship', 'Scholarship announcement', 'Share a scholarship opportunity', 'emerald', 'stats', {
    eyebrow: 'Scholarship', title: 'Merit scholarships for 2027', sub: 'Because talent should never wait for money',
    stats: [['₹5 L', 'Total awards'], ['100', 'Scholarships'], ['31 Jan', 'Last date']],
    body: ['We are proud to announce our merit scholarship programme. Eligible students can apply online.'],
    list: ['Open to all students above 17 years', 'Based on marks and a short essay', 'Results announced in February'],
    cta: ['Check eligibility', 'https://'],
  }),
  D('education', 'we-are-hiring', 'We’re hiring', 'Announce open roles to candidates', 'violet', 'editorial', {
    eyebrow: 'Join our team', title: 'We’re hiring: come build with us',
    body: ['We are growing fast and looking for kind, curious people. If that sounds like you, we would love to hear from you.'],
    card: { eyebrow: 'Featured role', title: 'Senior Product Designer · Remote', text: '3+ years of experience, a strong portfolio and a love for detail. Full-time, India.', btn: ['View role', 'https://'] },
    list: ['Frontend Engineer · Bengaluru', 'Customer Success Lead · Mumbai', 'Content Marketer · Remote'],
    cta: ['See all open roles', 'https://'], role: 'People & Culture',
  }),
  D('education', 'interview-invitation', 'Interview invitation', 'Invite a candidate with schedule and tips', 'slate', 'invite', {
    eyebrow: 'Interview invitation', title: 'We’d like to meet you', sub: 'Thank you for applying. You’ve been shortlisted.',
    hi: 'Dear {{name|candidate}},',
    body: ['We were impressed by your application and would like to invite you to an interview. Please find the schedule below.'],
    table: [['Date', 'Wednesday, 17 December'], ['Time', '2:00 PM IST'], ['Mode', 'Video call (link below)'], ['Duration', '45 minutes']],
    list: ['Keep your CV and portfolio handy', 'Test your camera and audio', 'Join 5 minutes early'],
    cta: ['Confirm interview slot', 'https://'],
  }, { dark: true }),
  D('education', 'certificate-congratulations', 'Congratulations & certificate', 'Celebrate course completion', 'gold', 'festive', {
    emoji: '🏆', eyebrow: 'Course completed', title: 'Congratulations, {{name|graduate}}!', sub: 'You did it. We are so proud of you.',
    body: ['You have successfully completed the programme. Your dedication and hard work truly paid off.', 'Your certificate is ready to download and share on LinkedIn.'],
    cta: ['Download certificate', 'https://'], signoff: 'Proudly yours,',
  }, { serif: true, dark: true }),

  /* ===== Welcome & Notifications ===== */
  D('welcome', 'welcome-onboarding', 'Welcome & get started', 'Greet a new user with three first steps', 'indigo', 'steps', {
    eyebrow: 'Welcome aboard', title: 'Welcome, {{name|friend}}! 🎉', sub: 'Your account is ready. Here is how to get started.',
    body: ['We are so happy you joined us. Follow these three simple steps to get value on day one.'],
    steps: [['Complete your profile', 'It takes under two minutes.'], ['Connect your tools', 'Bring your data in with one click.'], ['Launch your first project', 'We will guide you the whole way.']],
    card: { eyebrow: 'Need a hand?', title: 'We’re here to help', text: 'Reply to this email any time. A real person will answer.' },
    cta: ['Get started', 'https://'],
  }),
  D('welcome', 'email-verification', 'Verify your email', 'A single clear call to verify an address', 'sky', 'card', {
    title: 'Verify your email address',
    body: ['Thanks for signing up! Please confirm that this is your email address so we can finish setting up your account.'],
    cta: ['Verify my email', 'https://'],
    card: { eyebrow: 'Didn’t sign up?', title: 'You can safely ignore this email', text: 'Nothing will happen unless you click the button above.' },
  }),
  D('welcome', 'thank-you-subscribing', 'Thanks for subscribing', 'Confirm a newsletter subscription', 'teal', 'heroFeatures', {
    eyebrow: 'You’re in', title: 'Thanks for subscribing!', sub: 'Great things are coming to your inbox',
    body: ['You are now on the list. Here is what you can expect from us.'],
    features: [['📬', 'Every Friday', 'One short, useful email.'], ['🎁', 'Subscriber perks', 'Early access and offers.'], ['🙋', 'Ask us anything', 'Just hit reply.']],
    cta: ['Read our latest issue', 'https://'],
  }),
  D('welcome', 'feedback-survey', 'Feedback survey', 'Ask for two minutes of feedback', 'orange', 'card', {
    title: 'Got 2 minutes for us?',
    body: ['Your opinion helps us improve. The survey has only five short questions, and everyone who responds enters a draw for a gift voucher.'],
    cta: ['Take the survey', 'https://'],
    table: [['Questions', '5'], ['Time needed', '2 minutes'], ['Prize', '₹2,000 gift voucher']],
  }),
  D('welcome', 'account-update', 'Account activity notice', 'Notify users about a change to their account', 'slate', 'receipt', {
    eyebrow: 'Security notice', title: 'Your account was updated',
    body: ['We are letting you know that a change was made to your account.'],
    table: [['Account', '{{email|your account}}'], ['Change', 'Password updated'], ['When', 'Today, 10:42 AM IST']],
    card: { eyebrow: 'Was this not you?', title: 'Secure your account now', text: 'Reply to this email right away and we will lock the account while we investigate.' },
    cta: ['Review activity', 'https://'],
  }),
  D('welcome', 'appointment-reminder', 'Appointment reminder', 'Remind someone of an upcoming appointment', 'teal', 'invite', {
    eyebrow: 'Reminder', title: 'Your appointment is tomorrow', sub: 'We are looking forward to seeing you',
    body: ['This is a friendly reminder about your upcoming appointment. Please arrive 10 minutes early.'],
    table: [['Date', 'Tuesday, 16 December'], ['Time', '5:30 PM'], ['Where', 'Clinic address, City']],
    list: ['Bring a valid photo ID', 'Carry any previous reports', 'Reply to this email to reschedule'],
    cta: ['Reschedule', 'https://'],
  }),
];

/* ---------------------------- build & write ---------------------------- */
function build(spec) {
  const t = { ...THEMES[spec.theme] };
  if (!t.c) throw new Error(`Unknown theme ${spec.theme}`);
  const layout = LAYOUTS[spec.layout];
  if (!layout) throw new Error(`Unknown layout ${spec.layout}`);
  const blocks = layout(spec.d, t, { dark: !!spec.opts.dark }).flat().filter(Boolean);
  return {
    settings: {
      bg: t.bg, contentBg: '#ffffff', width: 600, fontFamily: spec.opts.serif ? SERIF : SANS, textColor: '#1f2937', linkColor: t.c,
      preheader: spec.d.sub || spec.d.title.replace(/\{\{[^}]*\}\}/g, ''), radius: 16,
    },
    blocks,
  };
}

fs.rmSync(OUT, { recursive: true, force: true });
for (const cat of CATEGORIES) {
  fs.mkdirSync(path.join(OUT, cat.id), { recursive: true });
  fs.writeFileSync(path.join(OUT, cat.id, '_category.json'), JSON.stringify(cat, null, 2));
}
const seen = new Set();
for (const t of TEMPLATES) {
  const id = `${t.category}.${t.slug}`;
  if (seen.has(id)) throw new Error(`Duplicate template id ${id}`);
  seen.add(id);
  if (!CATEGORIES.some((c) => c.id === t.category)) throw new Error(`Unknown category for ${id}`);
  const file = { id, name: t.name, category: t.category, description: t.description, tags: [t.category, t.layout], accent: THEMES[t.theme].c, doc: build(t) };
  fs.writeFileSync(path.join(OUT, t.category, `${t.slug}.json`), JSON.stringify(file, null, 2));
}
const perCat = CATEGORIES.map((c) => `${c.id}:${TEMPLATES.filter((t) => t.category === c.id).length}`).join(' ');
console.log(`Generated ${TEMPLATES.length} templates in ${CATEGORIES.length} folders (${perCat})`);
