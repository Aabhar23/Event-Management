import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { badRequest } from './errors.js';

export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');

const IMAGE_TYPES = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };
const DOC_TYPES = { ...IMAGE_TYPES, 'application/pdf': '.pdf' };

function makeUploader(allowed) {
  return multer({
    storage: multer.diskStorage({
      destination: UPLOAD_DIR,
      // Random name + extension derived from the validated mime type (never trust the client filename).
      filename: (req, file, cb) => cb(null, `${crypto.randomBytes(16).toString('hex')}${allowed[file.mimetype]}`),
    }),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) =>
      allowed[file.mimetype] ? cb(null, true) : cb(badRequest('Unsupported file type. Use PNG, JPG, WEBP or GIF' + (allowed === DOC_TYPES ? ' (or PDF).' : '.'))),
  });
}

export const imageUpload = makeUploader(IMAGE_TYPES);
export const documentUpload = makeUploader(DOC_TYPES);

export const fileUrl = (file) => (file ? `/uploads/${file.filename}` : null);
