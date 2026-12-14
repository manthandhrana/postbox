import multer from 'multer';
import path from 'node:path';
import { config } from '../config/index.js';
import { HttpError } from '../utils/httpError.js';

const RECIPIENT_EXT = new Set(['.csv', '.tsv', '.txt', '.xlsx', '.xls', '.pdf', '.json']);

// Recipient lists: kept in memory only, parsed and discarded.
export const recipientUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 5 },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!RECIPIENT_EXT.has(ext)) {
      return cb(new HttpError(400, `Unsupported file type "${ext || 'unknown'}". Use CSV, XLSX, PDF, TXT or JSON.`));
    }
    cb(null, true);
  },
});

// Images for the editor: memory first, then validated by magic bytes before being written to disk.
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
});
