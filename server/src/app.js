import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { env } from './config/env.js';
import { query } from './config/db.js';
import { storage } from './config/storage.js';
import authRoutes from './routes/auth.routes.js';
import categoryRoutes from './routes/category.routes.js';
import storyRoutes from './routes/story.routes.js';
import episodeRoutes from './routes/episode.routes.js';
import historyRoutes from './routes/history.routes.js';
import mediaRoutes from './routes/media.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { asyncHandler, errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://www.youtube.com', 'https://s.ytimg.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          mediaSrc: ["'self'", 'blob:', 'https:'],
          frameSrc: ["'self'", 'https://www.youtube.com', 'https://www.youtube-nocookie.com'],
          connectSrc: ["'self'", 'https:'],
          upgradeInsecureRequests: null,
        },
      },
    })
  );

  const configuredOrigins = env.clientUrl
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use((req, res, next) => {
    const host = req.get('x-forwarded-host') || req.get('host');
    return cors({
      origin(origin, cb) {
        if (!origin) return cb(null, true);
        if (
          configuredOrigins.includes('*') ||
          configuredOrigins.includes(origin) ||
          (host && (origin === `https://${host}` || origin === `http://${host}`))
        ) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
    })(req, res, next);
  });

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many authentication attempts. Please try again shortly.' },
  });

  // Serve uploaded thumbnails with cache headers
  app.use(
    '/uploads/thumbnails',
    express.static(path.join(storage.baseDir, 'thumbnails'), {
      maxAge: '7d',
      immutable: true,
    })
  );

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', service: 'steav-ai-api' });
  });

  app.get(
    '/api/settings/public',
    asyncHandler(async (_req, res) => {
      const rows = await query('SELECT setting_key, setting_value FROM site_settings');
      const map = Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
      res.json({
        success: true,
        data: {
          site_name: map.site_name || 'STEAV_AI',
          site_tagline: map.site_tagline || 'Original Cinema & Episodic Stories',
          allow_registration: map.allow_registration !== 'false',
          featured_autoplay: map.featured_autoplay !== 'false',
        },
      });
    })
  );

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/stories', storyRoutes);
  app.use('/api/episodes', episodeRoutes);
  app.use('/api/history', historyRoutes);
  app.use('/api/media', mediaRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', notFoundHandler);

  // Serve built React frontend in production / single-port hosting
  const clientDistDir = path.resolve(env.serverRoot, '../client/dist');
  const clientIndexHtml = path.join(clientDistDir, 'index.html');
  if (fs.existsSync(clientIndexHtml)) {
    app.use(
      express.static(clientDistDir, {
        maxAge: '7d',
        index: false,
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        return next();
      }
      res.sendFile(clientIndexHtml);
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
