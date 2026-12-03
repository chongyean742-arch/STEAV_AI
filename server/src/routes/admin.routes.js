import express from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { query, queryOne } from '../config/db.js';
import { storage } from '../config/storage.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import {
  uploadThumbnailMiddleware,
  uploadEpisodeMediaMiddleware,
  cleanupUploadedTempFiles,
} from '../middleware/upload.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import { STORY_CARD_SELECT, normalizeStoryRow } from '../utils/storyQueries.js';

const router = express.Router();

router.use(requireAuth, requireAdmin);

const parseBoolean = (val, fallback = false) => {
  if (typeof val === 'boolean') return val;
  if (val === 'true' || val === '1' || val === 1) return true;
  if (val === 'false' || val === '0' || val === 0) return false;
  return fallback;
};

const optionalHttpUrl = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    'URL must start with http:// or https://'
  );

const storySchema = z.object({
  title: z.string().trim().min(1, 'Story title is required').max(255),
  description: z.string().trim().min(5, 'Description must be at least 5 characters').max(5000),
  categoryId: z.coerce.number().int().positive('Please select a category'),
  storyType: z.enum(['series', 'movie']).default('series'),
  status: z.enum(['published', 'draft']).default('published'),
  isFeatured: z.any().optional(),
  releaseDate: z.string().trim().optional().nullable(),
  thumbnailUrl: optionalHttpUrl,
});

const episodeSchema = z.object({
  storyId: z.coerce.number().int().positive('Please select a story'),
  episodeNumber: z.coerce.number().int().min(1, 'Episode number must be at least 1'),
  title: z.string().trim().min(1, 'Episode title is required').max(255),
  description: z.string().trim().max(4000).optional().default(''),
  durationSeconds: z.coerce.number().int().min(0).default(0),
  status: z.enum(['published', 'draft']).default('published'),
  videoUrl: optionalHttpUrl,
  thumbnailUrl: optionalHttpUrl,
});

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(80),
  description: z.string().trim().max(255).optional().default(''),
  icon: z.string().trim().max(60).optional().default('Film'),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Accent color must be a valid hex code (e.g. #06B6D4)')
    .optional()
    .default('#06B6D4'),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

/* ---------------- OVERVIEW ---------------- */

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [totals, topStories, recentEpisodes, categoryBreakdown] = await Promise.all([
      queryOne(`
        SELECT
          (SELECT COUNT(*) FROM stories) AS totalStories,
          (SELECT COUNT(*) FROM stories WHERE status = 'published') AS publishedStories,
          (SELECT COUNT(*) FROM stories WHERE status = 'draft') AS draftStories,
          (SELECT COUNT(*) FROM episodes) AS totalEpisodes,
          (SELECT COUNT(*) FROM users) AS totalUsers,
          (SELECT COALESCE(SUM(views_count), 0) FROM stories) AS totalViews,
          (SELECT COALESCE(SUM(likes_count), 0) FROM stories) AS totalLikes,
          (SELECT COUNT(*) FROM categories) AS totalCategories
      `),
      query(
        `SELECT s.id, s.title, s.slug, s.thumbnail_url, s.story_type, s.status, s.views_count, s.likes_count,
                c.name AS category_name,
                (SELECT COUNT(*) FROM episodes e WHERE e.story_id = s.id) AS episode_count
         FROM stories s
         INNER JOIN categories c ON c.id = s.category_id
         ORDER BY s.views_count DESC, s.created_at DESC
         LIMIT 5`
      ),
      query(
        `SELECT e.id, e.episode_number, e.title, e.duration_seconds, e.status, e.views_count, e.created_at,
                s.id AS story_id, s.title AS story_title, s.thumbnail_url AS story_thumbnail,
                COALESCE(e.thumbnail_url, s.thumbnail_url) AS thumbnail_url
         FROM episodes e
         INNER JOIN stories s ON s.id = e.story_id
         ORDER BY e.created_at DESC
         LIMIT 6`
      ),
      query(
        `SELECT c.id, c.name, c.accent_color, COUNT(s.id) AS story_count, COALESCE(SUM(s.views_count), 0) AS views_count
         FROM categories c
         LEFT JOIN stories s ON s.category_id = c.id
         GROUP BY c.id
         ORDER BY story_count DESC, c.sort_order ASC`
      ),
    ]);

    res.json({
      success: true,
      data: {
        stats: {
          totalStories: Number(totals?.totalStories || 0),
          publishedStories: Number(totals?.publishedStories || 0),
          draftStories: Number(totals?.draftStories || 0),
          totalEpisodes: Number(totals?.totalEpisodes || 0),
          totalUsers: Number(totals?.totalUsers || 0),
          totalViews: Number(totals?.totalViews || 0),
          totalLikes: Number(totals?.totalLikes || 0),
          totalCategories: Number(totals?.totalCategories || 0),
        },
        topStories: topStories.map((s) => ({
          ...s,
          views_count: Number(s.views_count || 0),
          likes_count: Number(s.likes_count || 0),
          episode_count: Number(s.episode_count || 0),
        })),
        recentEpisodes: recentEpisodes.map((ep) => ({
          ...ep,
          duration_seconds: Number(ep.duration_seconds || 0),
          views_count: Number(ep.views_count || 0),
        })),
        categoryBreakdown: categoryBreakdown.map((c) => ({
          ...c,
          story_count: Number(c.story_count || 0),
          views_count: Number(c.views_count || 0),
        })),
      },
    });
  })
);

/* ---------------- STORIES MANAGEMENT ---------------- */

router.get(
  '/stories',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, Number.parseInt(req.query.limit, 10) || 20));
    const offset = (page - 1) * limit;
    const { q, status, categoryId } = req.query;

    const conditions = ['1 = 1'];
    const params = [];

    if (q && String(q).trim()) {
      const pattern = `%${String(q).trim()}%`;
      conditions.push('(s.title LIKE ? OR s.description LIKE ?)');
      params.push(pattern, pattern);
    }
    if (status === 'published' || status === 'draft') {
      conditions.push('s.status = ?');
      params.push(status);
    }
    if (categoryId && /^\d+$/.test(String(categoryId))) {
      conditions.push('s.category_id = ?');
      params.push(Number(categoryId));
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countRow = await queryOne(
      `SELECT COUNT(*) AS total FROM stories s ${whereClause}`,
      params
    );
    const total = Number(countRow?.total || 0);

    const rows = await query(
      `SELECT
        s.*,
        c.name AS category_name,
        c.slug AS category_slug,
        c.accent_color AS category_accent,
        (SELECT COUNT(*) FROM episodes e WHERE e.story_id = s.id) AS episode_count
       FROM stories s
       INNER JOIN categories c ON c.id = s.category_id
       ${whereClause}
       ORDER BY s.created_at DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    res.json({
      success: true,
      data: {
        items: rows.map(normalizeStoryRow),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  })
);

router.post(
  '/stories',
  uploadThumbnailMiddleware,
  asyncHandler(async (req, res) => {
    try {
      const data = storySchema.parse(req.body);
      if (!req.file && !data.thumbnailUrl) {
        throw new AppError('Please upload a story thumbnail image or paste an image URL.', 400);
      }

      const category = await queryOne('SELECT id FROM categories WHERE id = ? LIMIT 1', [
        data.categoryId,
      ]);
      if (!category) {
        throw new AppError('Selected category does not exist.', 400);
      }

      const finalThumbUrl = req.file
        ? (await storage.saveThumbnail(req.file)).url
        : data.thumbnailUrl;
      const slug = await generateUniqueSlug('stories', data.title);
      const isFeatured = parseBoolean(data.isFeatured, false) ? 1 : 0;
      const releaseDate = data.releaseDate || new Date().toISOString().slice(0, 10);

      const result = await query(
        `INSERT INTO stories
          (title, slug, description, thumbnail_url, backdrop_url, category_id, story_type, status, is_featured, release_date, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.title,
          slug,
          data.description,
          finalThumbUrl,
          finalThumbUrl,
          data.categoryId,
          data.storyType,
          data.status,
          isFeatured,
          releaseDate,
          req.user.id,
        ]
      );

      const created = await queryOne(`${STORY_CARD_SELECT} WHERE s.id = ? LIMIT 1`, [
        result.insertId,
      ]);

      res.status(201).json({
        success: true,
        message: 'Story created successfully.',
        data: normalizeStoryRow(created),
      });
    } catch (err) {
      await cleanupUploadedTempFiles(req);
      throw err;
    }
  })
);

router.put(
  '/stories/:id',
  uploadThumbnailMiddleware,
  asyncHandler(async (req, res) => {
    try {
      const storyId = Number.parseInt(req.params.id, 10);
      if (!storyId) throw new AppError('Invalid story ID.', 400);

      const existing = await queryOne('SELECT * FROM stories WHERE id = ? LIMIT 1', [storyId]);
      if (!existing) throw new AppError('Story not found.', 404);

      const data = storySchema.parse(req.body);
      const category = await queryOne('SELECT id FROM categories WHERE id = ? LIMIT 1', [
        data.categoryId,
      ]);
      if (!category) throw new AppError('Selected category does not exist.', 400);

      let thumbnailUrl = existing.thumbnail_url;
      let backdropUrl = existing.backdrop_url;
      if (req.file) {
        const savedThumb = await storage.saveThumbnail(req.file);
        thumbnailUrl = savedThumb.url;
        backdropUrl = savedThumb.url;
      } else if (data.thumbnailUrl) {
        thumbnailUrl = data.thumbnailUrl;
        backdropUrl = data.thumbnailUrl;
      }

      const slug =
        data.title !== existing.title
          ? await generateUniqueSlug('stories', data.title, storyId)
          : existing.slug;
      const isFeatured =
        data.isFeatured !== undefined
          ? parseBoolean(data.isFeatured, Boolean(existing.is_featured))
          : Boolean(existing.is_featured);
      const releaseDate = data.releaseDate || existing.release_date;

      await query(
        `UPDATE stories
         SET title = ?, slug = ?, description = ?, thumbnail_url = ?, backdrop_url = ?,
             category_id = ?, story_type = ?, status = ?, is_featured = ?, release_date = ?
         WHERE id = ?`,
        [
          data.title,
          slug,
          data.description,
          thumbnailUrl,
          backdropUrl,
          data.categoryId,
          data.storyType,
          data.status,
          isFeatured ? 1 : 0,
          releaseDate,
          storyId,
        ]
      );

      if (req.file && existing.thumbnail_url && existing.thumbnail_url !== thumbnailUrl) {
        await storage.deleteMediaByUrl(existing.thumbnail_url);
      }

      const updated = await queryOne(`${STORY_CARD_SELECT} WHERE s.id = ? LIMIT 1`, [storyId]);
      res.json({
        success: true,
        message: 'Story updated successfully.',
        data: normalizeStoryRow(updated),
      });
    } catch (err) {
      await cleanupUploadedTempFiles(req);
      throw err;
    }
  })
);

router.patch(
  '/stories/:id/status',
  asyncHandler(async (req, res) => {
    const storyId = Number.parseInt(req.params.id, 10);
    if (!storyId) throw new AppError('Invalid story ID.', 400);

    const existing = await queryOne('SELECT id, status, is_featured FROM stories WHERE id = ? LIMIT 1', [
      storyId,
    ]);
    if (!existing) throw new AppError('Story not found.', 404);

    const nextStatus =
      req.body.status === 'published' || req.body.status === 'draft'
        ? req.body.status
        : existing.status;
    const nextFeatured =
      req.body.isFeatured !== undefined
        ? parseBoolean(req.body.isFeatured, Boolean(existing.is_featured))
          ? 1
          : 0
        : existing.is_featured;

    await query('UPDATE stories SET status = ?, is_featured = ? WHERE id = ?', [
      nextStatus,
      nextFeatured,
      storyId,
    ]);

    res.json({
      success: true,
      message: 'Story status updated.',
      data: { id: storyId, status: nextStatus, is_featured: Boolean(nextFeatured) },
    });
  })
);

router.delete(
  '/stories/:id',
  asyncHandler(async (req, res) => {
    const storyId = Number.parseInt(req.params.id, 10);
    if (!storyId) throw new AppError('Invalid story ID.', 400);

    const story = await queryOne('SELECT id, thumbnail_url, backdrop_url FROM stories WHERE id = ?', [
      storyId,
    ]);
    if (!story) throw new AppError('Story not found.', 404);

    const episodes = await query('SELECT video_url, thumbnail_url FROM episodes WHERE story_id = ?', [
      storyId,
    ]);

    await query('DELETE FROM stories WHERE id = ?', [storyId]);

    await Promise.all([
      storage.deleteMediaByUrl(story.thumbnail_url),
      story.backdrop_url !== story.thumbnail_url
        ? storage.deleteMediaByUrl(story.backdrop_url)
        : Promise.resolve(),
      ...episodes.flatMap((ep) => [
        storage.deleteMediaByUrl(ep.video_url),
        storage.deleteMediaByUrl(ep.thumbnail_url),
      ]),
    ]);

    res.json({ success: true, message: 'Story and all its episodes were deleted.' });
  })
);

/* ---------------- EPISODES MANAGEMENT ---------------- */

router.get(
  '/episodes',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(50, Number.parseInt(req.query.limit, 10) || 25));
    const offset = (page - 1) * limit;
    const { storyId, status, q } = req.query;

    const conditions = ['1 = 1'];
    const params = [];

    if (storyId && /^\d+$/.test(String(storyId))) {
      conditions.push('e.story_id = ?');
      params.push(Number(storyId));
    }
    if (status === 'published' || status === 'draft') {
      conditions.push('e.status = ?');
      params.push(status);
    }
    if (q && String(q).trim()) {
      const pattern = `%${String(q).trim()}%`;
      conditions.push('(e.title LIKE ? OR s.title LIKE ?)');
      params.push(pattern, pattern);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const countRow = await queryOne(
      `SELECT COUNT(*) AS total
       FROM episodes e
       INNER JOIN stories s ON s.id = e.story_id
       ${whereClause}`,
      params
    );
    const total = Number(countRow?.total || 0);

    const rows = await query(
      `SELECT
        e.*,
        s.title AS story_title,
        s.slug AS story_slug,
        s.thumbnail_url AS story_thumbnail,
        COALESCE(e.thumbnail_url, s.thumbnail_url) AS effective_thumbnail
       FROM episodes e
       INNER JOIN stories s ON s.id = e.story_id
       ${whereClause}
       ORDER BY e.created_at DESC, e.episode_number ASC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    res.json({
      success: true,
      data: {
        items: rows.map((row) => ({
          ...row,
          duration_seconds: Number(row.duration_seconds || 0),
          views_count: Number(row.views_count || 0),
          thumbnail_url: row.effective_thumbnail,
          has_custom_thumbnail: Boolean(row.thumbnail_url),
        })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  })
);

router.post(
  '/episodes',
  uploadEpisodeMediaMiddleware,
  asyncHandler(async (req, res) => {
    try {
      const data = episodeSchema.parse(req.body);
      const videoFile = req.files?.video?.[0];
      const thumbFile = req.files?.thumbnail?.[0];

      if (!videoFile && !data.videoUrl) {
        throw new AppError('Please upload a video file or paste a direct video URL.', 400);
      }

      if (thumbFile && thumbFile.size > env.storage.maxThumbnailBytes) {
        throw new AppError(
          `Thumbnail exceeds maximum allowed size of ${Math.round(env.storage.maxThumbnailBytes / 1024 / 1024)}MB.`,
          413
        );
      }

      const story = await queryOne('SELECT id, thumbnail_url FROM stories WHERE id = ? LIMIT 1', [
        data.storyId,
      ]);
      if (!story) throw new AppError('Selected story not found.', 404);

      const duplicateNum = await queryOne(
        'SELECT id FROM episodes WHERE story_id = ? AND episode_number = ? LIMIT 1',
        [data.storyId, data.episodeNumber]
      );
      if (duplicateNum) {
        throw new AppError(
          `Episode ${data.episodeNumber} already exists for this story. Choose a different episode number.`,
          409
        );
      }

      const finalVideoUrl = videoFile
        ? (await storage.saveVideo(videoFile)).url
        : data.videoUrl;
      let savedThumbUrl = data.thumbnailUrl || null;
      if (thumbFile) {
        const savedThumb = await storage.saveThumbnail(thumbFile);
        savedThumbUrl = savedThumb.url;
      }

      const result = await query(
        `INSERT INTO episodes
          (story_id, episode_number, title, description, video_url, thumbnail_url, duration_seconds, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.storyId,
          data.episodeNumber,
          data.title,
          data.description || '',
          finalVideoUrl,
          savedThumbUrl,
          data.durationSeconds,
          data.status,
        ]
      );

      const created = await queryOne('SELECT * FROM episodes WHERE id = ?', [result.insertId]);
      res.status(201).json({
        success: true,
        message: 'Episode uploaded and created successfully.',
        data: {
          ...created,
          thumbnail_url: created.thumbnail_url || story.thumbnail_url,
          duration_seconds: Number(created.duration_seconds || 0),
        },
      });
    } catch (err) {
      await cleanupUploadedTempFiles(req);
      throw err;
    }
  })
);

router.put(
  '/episodes/:id',
  uploadEpisodeMediaMiddleware,
  asyncHandler(async (req, res) => {
    try {
      const episodeId = Number.parseInt(req.params.id, 10);
      if (!episodeId) throw new AppError('Invalid episode ID.', 400);

      const existing = await queryOne('SELECT * FROM episodes WHERE id = ? LIMIT 1', [episodeId]);
      if (!existing) throw new AppError('Episode not found.', 404);

      const data = episodeSchema.parse(req.body);
      const videoFile = req.files?.video?.[0];
      const thumbFile = req.files?.thumbnail?.[0];

      if (thumbFile && thumbFile.size > env.storage.maxThumbnailBytes) {
        throw new AppError('Thumbnail file exceeds maximum allowed size.', 413);
      }

      const duplicateNum = await queryOne(
        'SELECT id FROM episodes WHERE story_id = ? AND episode_number = ? AND id != ? LIMIT 1',
        [data.storyId, data.episodeNumber, episodeId]
      );
      if (duplicateNum) {
        throw new AppError(
          `Episode ${data.episodeNumber} already exists for this story.`,
          409
        );
      }

      let videoUrl = existing.video_url;
      let thumbnailUrl = existing.thumbnail_url;

      if (videoFile) {
        const savedVideo = await storage.saveVideo(videoFile);
        videoUrl = savedVideo.url;
      } else if (data.videoUrl) {
        videoUrl = data.videoUrl;
      }

      if (thumbFile) {
        const savedThumb = await storage.saveThumbnail(thumbFile);
        thumbnailUrl = savedThumb.url;
      } else if (data.thumbnailUrl) {
        thumbnailUrl = data.thumbnailUrl;
      }

      await query(
        `UPDATE episodes
         SET story_id = ?, episode_number = ?, title = ?, description = ?,
             video_url = ?, thumbnail_url = ?, duration_seconds = ?, status = ?
         WHERE id = ?`,
        [
          data.storyId,
          data.episodeNumber,
          data.title,
          data.description || '',
          videoUrl,
          thumbnailUrl,
          data.durationSeconds,
          data.status,
          episodeId,
        ]
      );

      if (videoFile && existing.video_url && existing.video_url !== videoUrl) {
        await storage.deleteMediaByUrl(existing.video_url);
      }
      if (thumbFile && existing.thumbnail_url && existing.thumbnail_url !== thumbnailUrl) {
        await storage.deleteMediaByUrl(existing.thumbnail_url);
      }

      const updated = await queryOne('SELECT * FROM episodes WHERE id = ?', [episodeId]);
      res.json({
        success: true,
        message: 'Episode updated successfully.',
        data: updated,
      });
    } catch (err) {
      await cleanupUploadedTempFiles(req);
      throw err;
    }
  })
);

router.patch(
  '/episodes/:id/status',
  asyncHandler(async (req, res) => {
    const episodeId = Number.parseInt(req.params.id, 10);
    if (!episodeId) throw new AppError('Invalid episode ID.', 400);

    const status = req.body.status === 'published' ? 'published' : 'draft';
    const result = await query('UPDATE episodes SET status = ? WHERE id = ?', [status, episodeId]);
    if (!result.affectedRows) throw new AppError('Episode not found.', 404);

    res.json({
      success: true,
      message: `Episode ${status === 'published' ? 'published' : 'unpublished'}.`,
      data: { id: episodeId, status },
    });
  })
);

router.delete(
  '/episodes/:id',
  asyncHandler(async (req, res) => {
    const episodeId = Number.parseInt(req.params.id, 10);
    if (!episodeId) throw new AppError('Invalid episode ID.', 400);

    const existing = await queryOne('SELECT id, video_url, thumbnail_url FROM episodes WHERE id = ?', [
      episodeId,
    ]);
    if (!existing) throw new AppError('Episode not found.', 404);

    await query('DELETE FROM episodes WHERE id = ?', [episodeId]);
    await Promise.all([
      storage.deleteMediaByUrl(existing.video_url),
      storage.deleteMediaByUrl(existing.thumbnail_url),
    ]);

    res.json({ success: true, message: 'Episode deleted successfully.' });
  })
);

/* ---------------- CATEGORIES MANAGEMENT ---------------- */

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const rows = await query(
      `SELECT c.*, COUNT(s.id) AS story_count
       FROM categories c
       LEFT JOIN stories s ON s.category_id = c.id
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`
    );
    res.json({
      success: true,
      data: rows.map((c) => ({ ...c, story_count: Number(c.story_count || 0) })),
    });
  })
);

router.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const data = categorySchema.parse(req.body);
    const slug = await generateUniqueSlug('categories', data.name);

    const result = await query(
      'INSERT INTO categories (name, slug, description, icon, accent_color, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      [data.name, slug, data.description, data.icon, data.accentColor, data.sortOrder]
    );

    const created = await queryOne('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      data: { ...created, story_count: 0 },
    });
  })
);

router.put(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!id) throw new AppError('Invalid category ID.', 400);

    const existing = await queryOne('SELECT * FROM categories WHERE id = ? LIMIT 1', [id]);
    if (!existing) throw new AppError('Category not found.', 404);

    const data = categorySchema.parse(req.body);
    const slug =
      data.name !== existing.name
        ? await generateUniqueSlug('categories', data.name, id)
        : existing.slug;

    await query(
      'UPDATE categories SET name = ?, slug = ?, description = ?, icon = ?, accent_color = ?, sort_order = ? WHERE id = ?',
      [data.name, slug, data.description, data.icon, data.accentColor, data.sortOrder, id]
    );

    const updated = await queryOne('SELECT * FROM categories WHERE id = ?', [id]);
    res.json({ success: true, message: 'Category updated successfully.', data: updated });
  })
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    if (!id) throw new AppError('Invalid category ID.', 400);

    const usage = await queryOne('SELECT COUNT(*) AS cnt FROM stories WHERE category_id = ?', [id]);
    if (Number(usage?.cnt || 0) > 0) {
      throw new AppError(
        `Cannot delete this category because ${usage.cnt} story/stories are assigned to it.`,
        409
      );
    }

    const result = await query('DELETE FROM categories WHERE id = ?', [id]);
    if (!result.affectedRows) throw new AppError('Category not found.', 404);

    res.json({ success: true, message: 'Category deleted successfully.' });
  })
);

/* ---------------- USERS MANAGEMENT ---------------- */

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const q = req.query.q ? String(req.query.q).trim() : '';
    const conditions = ['1 = 1'];
    const params = [];

    if (q) {
      conditions.push('(u.name LIKE ? OR u.email LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }

    const users = await query(
      `SELECT
        u.id, u.name, u.email, u.role, u.is_active, u.created_at,
        (SELECT COUNT(*) FROM watch_history wh WHERE wh.user_id = u.id) AS history_count,
        (SELECT COUNT(*) FROM likes l WHERE l.user_id = u.id) AS likes_count
       FROM users u
       WHERE ${conditions.join(' AND ')}
       ORDER BY u.created_at DESC`,
      params
    );

    res.json({
      success: true,
      data: users.map((u) => ({
        ...u,
        is_active: Boolean(u.is_active),
        history_count: Number(u.history_count || 0),
        likes_count: Number(u.likes_count || 0),
      })),
    });
  })
);

router.patch(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const userId = Number.parseInt(req.params.id, 10);
    if (!userId) throw new AppError('Invalid user ID.', 400);

    const target = await queryOne('SELECT id, role, is_active FROM users WHERE id = ?', [userId]);
    if (!target) throw new AppError('User not found.', 404);

    if (userId === req.user.id) {
      if (req.body.role === 'user' || req.body.isActive === false) {
        throw new AppError('You cannot demote or deactivate your own admin account.', 400);
      }
    }

    const nextRole = req.body.role === 'admin' || req.body.role === 'user' ? req.body.role : target.role;
    const nextActive =
      typeof req.body.isActive === 'boolean' ? (req.body.isActive ? 1 : 0) : target.is_active;

    await query('UPDATE users SET role = ?, is_active = ? WHERE id = ?', [
      nextRole,
      nextActive,
      userId,
    ]);

    const updated = await queryOne(
      'SELECT id, name, email, role, is_active, created_at FROM users WHERE id = ?',
      [userId]
    );
    res.json({
      success: true,
      message: 'User permissions updated.',
      data: { ...updated, is_active: Boolean(updated.is_active) },
    });
  })
);

/* ---------------- SITE SETTINGS ---------------- */

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const rows = await query('SELECT setting_key, setting_value FROM site_settings');
    const settings = Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));
    res.json({
      success: true,
      data: {
        site_name: settings.site_name || 'STEAV_AI',
        site_tagline: settings.site_tagline || 'Original Cinema & Episodic Stories',
        allow_registration: settings.allow_registration !== 'false',
        featured_autoplay: settings.featured_autoplay !== 'false',
        max_thumbnail_mb: Math.round(env.storage.maxThumbnailBytes / 1024 / 1024),
        max_video_mb: Math.round(env.storage.maxVideoBytes / 1024 / 1024),
        storage_driver: env.storage.driver,
      },
    });
  })
);

router.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      site_name: z.string().trim().min(2).max(80).optional(),
      site_tagline: z.string().trim().max(200).optional(),
      allow_registration: z.boolean().optional(),
      featured_autoplay: z.boolean().optional(),
    });
    const data = schema.parse(req.body);

    const entries = [];
    if (data.site_name !== undefined) entries.push(['site_name', data.site_name]);
    if (data.site_tagline !== undefined) entries.push(['site_tagline', data.site_tagline]);
    if (data.allow_registration !== undefined)
      entries.push(['allow_registration', String(data.allow_registration)]);
    if (data.featured_autoplay !== undefined)
      entries.push(['featured_autoplay', String(data.featured_autoplay)]);

    for (const [k, v] of entries) {
      await query(
        `INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [k, v]
      );
    }

    res.json({ success: true, message: 'Platform settings saved.' });
  })
);

export default router;
