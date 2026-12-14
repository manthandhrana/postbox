import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { blankDoc } from '../lib/renderEmail.js';

// The "working campaign": the design being edited, the message fields and the recipient list.
// The design and message fields are kept in localStorage so a refresh never loses work.
const DRAFT_KEY = 'postbox_draft_v1';
const Ctx = createContext(null);
export const useCampaign = () => useContext(Ctx);

function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (d?.doc?.blocks) return d;
  } catch {
    /* no draft */
  }
  return null;
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
    sessionStorage.removeItem('postbox_job');
  } catch {
    /* ignore */
  }
}

const emptyRecipients = { recipients: [], invalid: [], duplicates: 0, columns: [] };

export function CampaignProvider({ children }) {
  const [draft] = useState(loadDraft);
  const [doc, setDoc] = useState(draft?.doc || blankDoc());
  const [templateName, setTemplateName] = useState(draft?.templateName || 'Untitled design');
  const [templateId, setTemplateId] = useState(draft?.templateId || null);
  const [subject, setSubject] = useState(draft?.subject || '');
  const [fromName, setFromName] = useState(draft?.fromName || '');
  const [replyTo, setReplyTo] = useState(draft?.replyTo || '');
  const [delayMs, setDelayMs] = useState(draft?.delayMs ?? 2000);
  const [onLimit, setOnLimit] = useState(draft?.onLimit || 'block');
  const [recipientData, setRecipientData] = useState(emptyRecipients);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ doc, templateName, templateId, subject, fromName, replyTo, delayMs, onLimit }),
        );
      } catch {
        /* storage full or blocked */
      }
    }, 500);
    return () => clearTimeout(t);
  }, [doc, templateName, templateId, subject, fromName, replyTo, delayMs, onLimit]);

  const loadTemplate = useCallback((t) => {
    setDoc(JSON.parse(JSON.stringify(t.doc)));
    setTemplateName(t.name);
    setTemplateId(t.id);
  }, []);

  const newDesign = useCallback(() => {
    setDoc(blankDoc());
    setTemplateName('Untitled design');
    setTemplateId(null);
  }, []);

  const value = useMemo(
    () => ({
      doc, setDoc, templateName, setTemplateName, templateId, setTemplateId,
      subject, setSubject, fromName, setFromName, replyTo, setReplyTo,
      delayMs, setDelayMs, onLimit, setOnLimit,
      recipientData, setRecipientData, loadTemplate, newDesign,
    }),
    [doc, templateName, templateId, subject, fromName, replyTo, delayMs, onLimit, recipientData, loadTemplate, newDesign],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
