import { Router } from 'express';
import { badRequest } from '../lib/errors.js';
import { documentUpload, fileUrl, imageUpload } from '../lib/upload.js';
import { requireOrg } from '../middleware/auth.js';

/** Authenticated image upload for organizers (banners, logos, speaker photos...). */
export const orgUploads = Router();
orgUploads.post('/', requireOrg, imageUpload.single('file'), (req, res) => {
  if (!req.file) throw badRequest('No file received');
  res.status(201).json({ url: fileUrl(req.file) });
});

/** Public upload used by "file upload" fields on registration forms (images or PDF, 5 MB). */
export const publicUploads = Router();
publicUploads.post('/', documentUpload.single('file'), (req, res) => {
  if (!req.file) throw badRequest('No file received');
  res.status(201).json({ url: fileUrl(req.file) });
});
