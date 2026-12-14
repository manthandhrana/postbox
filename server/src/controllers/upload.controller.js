import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from '../config/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';

// Decide the real image type from the file's first bytes, never from the client's claim.
export function detectImageType(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8') return 'gif';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

export const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose an image to upload.');
  const type = detectImageType(req.file.buffer);
  if (!type) throw new HttpError(400, 'Only PNG, JPG, GIF or WEBP images are allowed.');
  await fs.mkdir(config.uploadsDir, { recursive: true });
  const name = `${crypto.randomUUID()}.${type}`;
  await fs.writeFile(path.join(config.uploadsDir, name), req.file.buffer);
  res.status(201).json({ url: `/uploads/${name}` });
});
