import express from 'express';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { storage } from '../config/storage.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

const MIME_BY_EXT = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

const STREAM_MIME_BY_EXT = {
  ...MIME_BY_EXT,
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

const ALLOWED_RELEASE_ORIGIN = 'https://github.com';
const ALLOWED_RELEASE_PATH_PREFIX = '/chongyean742-arch/STEAV_AI/releases/download/';

function parseAllowedMediaUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new AppError('Missing media url', 400);
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AppError('Invalid media url', 400);
  }
  if (
    parsed.origin !== ALLOWED_RELEASE_ORIGIN ||
    parsed.username ||
    parsed.password ||
    !parsed.pathname.startsWith(ALLOWED_RELEASE_PATH_PREFIX)
  ) {
    throw new AppError('Media URL is not allowed', 403);
  }
  return parsed;
}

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

/**
 * Proxy allowlisted GitHub Release assets with inline disposition, proper MIME types,
 * and HTTP 206 byte-range streaming so mobile browsers (iOS Safari, Android WebView,
 * in-app browsers) play MP4 videos cleanly instead of failing on application/octet-stream.
 */
router.get('/stream', async (req, res, next) => {
  let targetUrl;
  try {
    targetUrl = parseAllowedMediaUrl(req.query.url);
  } catch (err) {
    return next(err);
  }

  const controller = new AbortController();
  let nodeStream = null;
  const cleanup = () => {
    if (!res.writableEnded) {
      if (!controller.signal.aborted) {
        controller.abort();
      }
      if (nodeStream) {
        nodeStream.destroy();
      }
    }
  };
  res.on('close', cleanup);

  try {
    const upstreamHeaders = {
      'User-Agent': 'STEAV_AI-MediaProxy/1.0',
    };
    if (req.headers.range) {
      upstreamHeaders.Range = req.headers.range;
    }

    const upstream = await fetch(targetUrl.toString(), {
      method: req.method === 'HEAD' ? 'HEAD' : 'GET',
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: controller.signal,
    });

    if (upstream.status === 416) {
      await upstream.body?.cancel?.().catch(() => {});
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) {
        res.setHeader('Content-Range', contentRange);
      }
      return res.status(416).end();
    }

    if (!upstream.ok && upstream.status !== 206) {
      await upstream.body?.cancel?.().catch(() => {});
      return next(new AppError(`Upstream media error (${upstream.status})`, 502));
    }

    const ext = path.extname(targetUrl.pathname).toLowerCase();
    const upstreamType = upstream.headers.get('content-type');
    const contentType =
      STREAM_MIME_BY_EXT[ext] ||
      (upstreamType && !upstreamType.includes('octet-stream') ? upstreamType : 'application/octet-stream');

    res.status(upstream.status);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }

    const etag = upstream.headers.get('etag');
    if (etag) {
      res.setHeader('ETag', etag);
    }

    const lastModified = upstream.headers.get('last-modified');
    if (lastModified) {
      res.setHeader('Last-Modified', lastModified);
    }

    if (req.method === 'HEAD' || !upstream.body) {
      await upstream.body?.cancel?.().catch(() => {});
      return res.end();
    }

    nodeStream = Readable.fromWeb(upstream.body);
    nodeStream.on('error', (streamErr) => {
      if (streamErr?.name === 'AbortError' || controller.signal.aborted) {
        res.destroy();
        return;
      }
      if (!res.headersSent) {
        next(new AppError('Failed to stream media', 502));
      } else {
        res.destroy();
      }
    });
    nodeStream.pipe(res);
  } catch (err) {
    if (err?.name === 'AbortError' || controller.signal.aborted) {
      return;
    }
    if (!res.headersSent) {
      return next(new AppError('Failed to fetch upstream media', 502));
    }
    res.destroy();
  }
});

export default router;
