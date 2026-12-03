import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { storage } from '../config/storage.js';
import { AppError } from './errorHandler.js';

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const ALLOWED_VIDEO_MIME = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
]);

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const ALLOWED_VIDEO_EXT = new Set(['.mp4', '.webm', '.mov', '.m4v']);

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fsSync.mkdirSync(storage.tmpDir, { recursive: true });
    cb(null, storage.tmpDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

function validateFile(file, allowedMime, allowedExt, label) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!allowedMime.has(file.mimetype) && !allowedExt.has(ext)) {
    return new AppError(`Invalid ${label} file format. Allowed: ${[...allowedExt].join(', ')}`, 400);
  }
  return null;
}

export const uploadThumbnailMiddleware = multer({
  storage: diskStorage,
  limits: { fileSize: env.storage.maxThumbnailBytes },
  fileFilter: (_req, file, cb) => {
    const err = validateFile(file, ALLOWED_IMAGE_MIME, ALLOWED_IMAGE_EXT, 'thumbnail image');
    cb(err, !err);
  },
}).single('thumbnail');

export const uploadEpisodeMediaMiddleware = multer({
  storage: diskStorage,
  limits: { fileSize: env.storage.maxVideoBytes },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'video') {
      const err = validateFile(file, ALLOWED_VIDEO_MIME, ALLOWED_VIDEO_EXT, 'video');
      return cb(err, !err);
    }
    if (file.fieldname === 'thumbnail') {
      const err = validateFile(file, ALLOWED_IMAGE_MIME, ALLOWED_IMAGE_EXT, 'thumbnail image');
      return cb(err, !err);
    }
    cb(new AppError(`Unexpected upload field: ${file.fieldname}`, 400), false);
  },
}).fields([
  { name: 'video', maxCount: 1 },
  { name: 'thumbnail', maxCount: 1 },
]);

export async function cleanupUploadedTempFiles(req) {
  const files = [];
  if (req.file) files.push(req.file);
  if (req.files) {
    for (const key of Object.keys(req.files)) {
      if (Array.isArray(req.files[key])) {
        files.push(...req.files[key]);
      }
    }
  }
  await Promise.all(files.map((f) => fs.unlink(f.path).catch(() => {})));
}
