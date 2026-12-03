import express from 'express';
import fs from 'fs';
import path from 'path';
import { storage } from '../config/storage.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

const MIME_BY_EXT = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

router.get('/videos/:filename', (req, res, next) => {
  try {
    const filePath = storage.resolveVideoPath(req.params.filename);
    if (!filePath) {
      return next(new AppError('Video file not found.', 404));
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || 'video/mp4';
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    if (!range) {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    const parts = range.replace(/bytes=/, '').split('-');
    const start = Number.parseInt(parts[0], 10);
    const requestedEnd = parts[1] ? Number.parseInt(parts[1], 10) : fileSize - 1;
    const end = Math.min(fileSize - 1, Number.isNaN(requestedEnd) ? fileSize - 1 : requestedEnd);

    if (Number.isNaN(start) || start >= fileSize || start > end) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
      return res.end();
    }

    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType,
    });

    const stream = fs.createReadStream(filePath, { start, end });
    stream.on('error', next);
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
});

export default router;
