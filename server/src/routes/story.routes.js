import express from 'express';
import { query, queryOne } from '../config/db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import {
  STORY_CARD_SELECT,
  normalizeStoryRow,
  getRecommendedStories,
} from '../utils/storyQueries.js';

const router = express.Router();

router.get(
  '/home',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const [featuredRows, latestRows, popularRows, categoryRows] = await Promise.all([
      query(
        `${STORY_CARD_SELECT}
         WHERE s.status = 'published' AND s.is_featured = 1
         ORDER BY s.created_at DESC
         LIMIT 5`
      ),
      query(
        `${STORY_CARD_SELECT}
         WHERE s.status = 'published'
         ORDER BY s.created_at DESC
         LIMIT 12`
      ),
      query(
        `${STORY_CARD_SELECT}
         WHERE s.status = 'published'
         ORDER BY s.views_count DESC, s.likes_count DESC, s.created_at DESC
         LIMIT 12`
      ),
      query(
        `SELECT
          c.id, c.name, c.slug, c.description, c.icon, c.accent_color, c.sort_order,
          COUNT(CASE WHEN s.status = 'published' THEN 1 END) AS story_count
         FROM categories c
         LEFT JOIN stories s ON s.category_id = c.id
         GROUP BY c.id
         ORDER BY c.sort_order ASC, c.name ASC`
      ),
    ]);

    let featured = featuredRows.map(normalizeStoryRow);
    if (featured.length === 0 && latestRows.length > 0) {
      featured = [normalizeStoryRow(latestRows[0])];
    }

    let continueWatching = [];
    if (req.user) {
      const historyRows = await query(
        `SELECT
          wh.id,
          wh.story_id,
          wh.episode_id,
          wh.progress_seconds,
          wh.duration_seconds,
          wh.completed,
          wh.last_watched_at,
          s.title AS story_title,
          s.slug AS story_slug,
          s.thumbnail_url AS story_thumbnail,
          s.story_type,
          c.name AS category_name,
          c.slug AS category_slug,
          e.episode_number,
          e.title AS episode_title,
          e.thumbnail_url AS episode_thumbnail,
          COALESCE(NULLIF(wh.duration_seconds, 0), e.duration_seconds) AS effective_duration
        FROM watch_history wh
        INNER JOIN stories s ON s.id = wh.story_id AND s.status = 'published'
        INNER JOIN episodes e ON e.id = wh.episode_id AND e.status = 'published'
        INNER JOIN categories c ON c.id = s.category_id
        WHERE wh.user_id = ?
        ORDER BY wh.last_watched_at DESC
        LIMIT 10`,
        [req.user.id]
      );

      continueWatching = historyRows.map((row) => {
        const dur = Number(row.effective_duration || 0);
        const prog = Number(row.progress_seconds || 0);
        return {
          ...row,
          completed: Boolean(row.completed),
          duration_seconds: dur,
          progress_percent: dur > 0 ? Math.min(100, Math.round((prog / dur) * 100)) : 0,
        };
      });
    }

    res.json({
      success: true,
      data: {
        featured,
        latest: latestRows.map(normalizeStoryRow),
        popular: popularRows.map(normalizeStoryRow),
        categories: categoryRows.map((c) => ({ ...c, story_count: Number(c.story_count || 0) })),
        continueWatching,
      },
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(48, Number.parseInt(req.query.limit, 10) || 12));
    const offset = (page - 1) * limit;

    const { q, category, type, sort, featured } = req.query;

    const conditions = ["s.status = 'published'"];
    const params = [];

    if (category && category !== 'all') {
      if (/^\d+$/.test(String(category))) {
        conditions.push('c.id = ?');
        params.push(Number(category));
      } else {
        conditions.push('c.slug = ?');
        params.push(String(category));
      }
    }

    if (type === 'movie' || type === 'series') {
      conditions.push('s.story_type = ?');
      params.push(type);
    }

    if (featured === 'true' || featured === '1') {
      conditions.push('s.is_featured = 1');
    }

    if (q && String(q).trim().length > 0) {
      const trimmed = String(q).trim();
      const pattern = `%${trimmed}%`;
      const numMatch = trimmed.match(/\d+/);
      const episodeNum = numMatch ? Number.parseInt(numMatch[0], 10) : -1;

      conditions.push(
        `(
          s.title LIKE ?
          OR s.description LIKE ?
          OR c.name LIKE ?
          OR EXISTS (
            SELECT 1 FROM episodes ep
            WHERE ep.story_id = s.id
              AND ep.status = 'published'
              AND (
                ep.title LIKE ?
                OR ep.description LIKE ?
                OR (? > 0 AND ep.episode_number = ?)
              )
          )
        )`
      );
      params.push(pattern, pattern, pattern, pattern, pattern, episodeNum, episodeNum);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    let orderBy = 's.created_at DESC';
    if (sort === 'popular') {
      orderBy = 's.views_count DESC, s.likes_count DESC, s.created_at DESC';
    } else if (sort === 'title') {
      orderBy = 's.title ASC';
    } else if (sort === 'oldest') {
      orderBy = 's.created_at ASC';
    }

    const countRow = await queryOne(
      `SELECT COUNT(*) AS total
       FROM stories s
       INNER JOIN categories c ON c.id = s.category_id
       ${whereClause}`,
      params
    );

    const total = Number(countRow?.total || 0);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const items = await query(
      `${STORY_CARD_SELECT}
       ${whereClause}
       ORDER BY ${orderBy}
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    res.json({
      success: true,
      data: {
        items: items.map(normalizeStoryRow),
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasMore: page < totalPages,
        },
      },
    });
  })
);

router.get(
  '/:idOrSlug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const rawParam = decodeURIComponent(req.params.idOrSlug);
    const isNumeric = /^\d+$/.test(rawParam);

    const storyRow = await queryOne(
      `${STORY_CARD_SELECT}
       WHERE ${isNumeric ? 's.id = ?' : 's.slug = ?'}
       LIMIT 1`,
      [isNumeric ? Number(rawParam) : rawParam]
    );

    if (!storyRow) {
      throw new AppError('Story not found.', 404);
    }

    if (storyRow.status !== 'published' && req.user?.role !== 'admin') {
      throw new AppError('Story not found.', 404);
    }

    const episodeWhere =
      req.user?.role === 'admin' && req.query.preview === '1'
        ? 'story_id = ?'
        : "story_id = ? AND status = 'published'";

    const episodes = await query(
      `SELECT
        id, story_id, episode_number, title, description,
        video_url, thumbnail_url, duration_seconds, status, views_count, created_at
       FROM episodes
       WHERE ${episodeWhere}
       ORDER BY episode_number ASC`,
      [storyRow.id]
    );

    let isLiked = false;
    let watchHistoryMap = {};
    let resumeEpisode = null;

    if (req.user) {
      const [likeRow, historyRows] = await Promise.all([
        queryOne('SELECT id FROM likes WHERE user_id = ? AND story_id = ? LIMIT 1', [
          req.user.id,
          storyRow.id,
        ]),
        query(
          `SELECT episode_id, progress_seconds, duration_seconds, completed, last_watched_at
           FROM watch_history
           WHERE user_id = ? AND story_id = ?
           ORDER BY last_watched_at DESC`,
          [req.user.id, storyRow.id]
        ),
      ]);

      isLiked = Boolean(likeRow);
      for (const h of historyRows) {
        watchHistoryMap[h.episode_id] = {
          progressSeconds: Number(h.progress_seconds || 0),
          durationSeconds: Number(h.duration_seconds || 0),
          completed: Boolean(h.completed),
          lastWatchedAt: h.last_watched_at,
        };
      }
      if (historyRows.length > 0) {
        resumeEpisode = episodes.find((e) => e.id === historyRows[0].episode_id) || null;
      }
    }

    const recommended = await getRecommendedStories({
      categoryId: storyRow.category_id,
      excludeStoryId: storyRow.id,
      limit: 6,
    });

    res.json({
      success: true,
      data: {
        story: {
          ...normalizeStoryRow(storyRow),
          isLiked,
        },
        episodes: episodes.map((ep) => ({
          ...ep,
          thumbnail_url: ep.thumbnail_url || storyRow.thumbnail_url,
          duration_seconds: Number(ep.duration_seconds || 0),
          views_count: Number(ep.views_count || 0),
          watch_progress: watchHistoryMap[ep.id] || null,
        })),
        resumeEpisodeId: resumeEpisode?.id || episodes[0]?.id || null,
        recommended,
      },
    });
  })
);

router.post(
  '/:id/like',
  requireAuth,
  asyncHandler(async (req, res) => {
    const storyId = Number.parseInt(req.params.id, 10);
    if (!storyId) throw new AppError('Invalid story ID.', 400);

    const story = await queryOne(
      "SELECT id FROM stories WHERE id = ? AND status = 'published' LIMIT 1",
      [storyId]
    );
    if (!story) throw new AppError('Story not found.', 404);

    const existing = await queryOne(
      'SELECT id FROM likes WHERE user_id = ? AND story_id = ? LIMIT 1',
      [req.user.id, storyId]
    );

    let liked;
    if (existing) {
      await query('DELETE FROM likes WHERE id = ?', [existing.id]);
      liked = false;
    } else {
      await query('INSERT INTO likes (user_id, story_id) VALUES (?, ?)', [req.user.id, storyId]);
      liked = true;
    }

    const countRow = await queryOne('SELECT COUNT(*) AS cnt FROM likes WHERE story_id = ?', [
      storyId,
    ]);
    const likesCount = Number(countRow?.cnt || 0);
    await query('UPDATE stories SET likes_count = ? WHERE id = ?', [likesCount, storyId]);

    res.json({
      success: true,
      data: { liked, likesCount },
    });
  })
);

export default router;
