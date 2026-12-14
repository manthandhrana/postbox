import { parseRecipientsInput } from '../services/recipient.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';

// Accepts multipart/form-data: optional "text" (pasted emails) and up to 5 "files".
export const parse = asyncHandler(async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.slice(0, 3_000_000) : '';
  const files = req.files || [];
  if (!text.trim() && !files.length) throw new HttpError(400, 'Paste some emails or choose a file.');
  res.json(await parseRecipientsInput({ text, files }));
});
