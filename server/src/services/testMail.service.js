import { newBlock, renderEmail } from '../lib/renderEmail.js';
import { htmlToText, oneLine } from '../utils/text.js';
import { sendMail } from './mailer.service.js';

// The small "your connection works" email used by the login page and the Account page.
export function buildConnectionTestMail(senderEmail, providerLabel) {
  const doc = {
    settings: { bg: '#eef2ff', contentBg: '#ffffff', width: 560, radius: 16, linkColor: '#4f46e5', fontFamily: 'Segoe UI, Roboto, Helvetica, Arial, sans-serif' },
    blocks: [
      newBlock('header', { brand: 'Postbox', emoji: '✉️', accent: '#4f46e5', links: [] }),
      newBlock('hero', {
        bg: '#4f46e5', eyebrow: 'Connection test', title: 'Your email connection works ✅',
        subtitle: 'This message was sent from your own mailbox using the app password you entered.', buttonText: '', padY: 44,
      }),
      newBlock('list', {
        items: `Sender: ${senderEmail}\nProvider: ${providerLabel}\nSent at: ${new Date().toUTCString()}`, marker: '✓', markerColor: '#4f46e5', padY: 18,
      }),
      newBlock('text', { text: 'You can now pick a template, add recipients and send. Delete this test email any time.', fontSize: 14, color: '#6b7280' }),
      newBlock('footer', { text: 'Sent by Postbox · connection test' }),
    ],
  };
  return { subject: 'Postbox connection test ✓', html: renderEmail(doc, { title: 'Postbox connection test' }) };
}

export async function sendConnectionTest(transporter, { from, to, providerLabel }) {
  const { subject, html } = buildConnectionTestMail(from, providerLabel);
  await sendMail(transporter, { from: { name: 'Postbox', address: from }, to, subject: oneLine(subject), html, text: htmlToText(html) });
}
