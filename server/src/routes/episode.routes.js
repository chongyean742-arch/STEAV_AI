import express from 'express';
import { query, queryOne } from '../config/db.js';
import { optionalAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { getRecommendedStories } from '../utils/storyQueries.js';

const router = express.Router();

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const episodeId = Number.parseInt(req.params.id, 10);
    if (!episodeId) throw new AppError('Invalid episode ID.', 400);

    const episode = await queryOne(
      `SELECT
        e.id, e.story_id, e.episode_number, e.title, e.description,
        e.video_url, e.thumbnail_url, e.duration_seconds, e.status, e.views_count, e.created_at,
        s.title AS story_title, s.slug AS story_slug, s.description AS story_description,
        s.thumbnail_url AS story_thumbnail, s.backdrop_url AS story_backdrop,
        s.category_id, s.story_type, s.status AS story_status,
        s.views_count AS story_views_count, s.likes_count AS story_likes_count,
        c.name AS category_name, c.slug AS category_slug, c.accent_color AS category_accent
      FROM episodes e
      INNER JOIN stories s ON s.id = e.story_id
      INNER JOIN categories c ON c.id = s.category_id
      WHERE e.id = ?
      LIMIT 1`,
      [episodeId]
    );

    if (!episode) {
      throw new AppError('Episode not found.', 404);
    }

    const isAdmin = req.user?.role === 'admin';
    if ((episode.status !== 'published' || episode.story_status !== 'published') && !isAdmin) {
      throw new AppError('Episode not found.', 404);
    }

    const siblingEpisodes = await query(
      `SELECT id, story_id, episode_number, title, description, thumbnail_url, duration_seconds, views_count
       FROM episodes
       WHERE story_id = ? ${isAdmin ? '' : "AND status = 'published'"}
       ORDER BY episode_number ASC`,
      [episode.story_id]
    );

    const currentIndex = siblingEpisodes.findIndex((ep) => ep.id === episode.id);
    const prevEpisode = currentIndex > 0 ? siblingEpisodes[currentIndex - 1] : null;
    const nextEpisode =
      currentIndex >= 0 && currentIndex < siblingEpisodes.length - 1
        ? siblingEpisodes[currentIndex + 1]
        : null;

    let isLiked = false;
    let watchProgress = null;
    if (req.user) {
      const [likeRow, historyRow] = await Promise.all([
        queryOne('SELECT id FROM likes WHERE user_id = ? AND story_id = ? LIMIT 1', [
          req.user.id,
          episode.story_id,
        ]),
        queryOne(
          'SELECT progress_seconds, duration_seconds, completed FROM watch_history WHERE user_id = ? AND episode_id = ? LIMIT 1',
          [req.user.id, episode.id]
        ),
      ]);
      isLiked = Boolean(likeRow);
      if (historyRow) {
        watchProgress = {
          progressSeconds: Number(historyRow.progress_seconds || 0),
          durationSeconds: Number(historyRow.duration_seconds || 0),
          completed: Boolean(historyRow.completed),
        };
      }
    }

    const recommended = await getRecommendedStories({
      categoryId: episode.category_id,
      excludeStoryId: episode.story_id,
      limit: 6,
    });

    res.json({
      success: true,
      data: {
        episode: {
          id: episode.id,
          story_id: episode.story_id,
          episode_number: episode.episode_number,
          title: episode.title,
          description: episode.description || episode.story_description,
          video_url: episode.video_url,
          thumbnail_url: episode.thumbnail_url || episode.story_thumbnail,
          duration_seconds: Number(episode.duration_seconds || 0),
          views_count: Number(episode.views_count || 0),
          created_at: episode.created_at,
        },
        story: {
          id: episode.story_id,
          title: episode.story_title,
          slug: episode.story_slug,
          description: episode.story_description,
          thumbnail_url: episode.story_thumbnail,
          backdrop_url: episode.story_backdrop || episode.story_thumbnail,
          story_type: episode.story_type,
          category_id: episode.category_id,
          category_name: episode.category_name,
          category_slug: episode.category_slug,
          category_accent: episode.category_accent,
          views_count: Number(episode.story_views_count || 0),
          likes_count: Number(episode.story_likes_count || 0),
          isLiked,
        },
        episodes: siblingEpisodes.map((ep) => ({
          ...ep,
          thumbnail_url: ep.thumbnail_url || episode.story_thumbnail,
          duration_seconds: Number(ep.duration_seconds || 0),
          views_count: Number(ep.views_count || 0),
        })),
        prevEpisode,
        nextEpisode,
        watchProgress,
        recommended,
      },
    });
  })
);

router.post(
  '/:id/view',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const episodeId = Number.parseInt(req.params.id, 10);
    if (!episodeId) throw new AppError('Invalid episode ID.', 400);

    const episode = await queryOne(
      `SELECT e.id, e.story_id, e.views_count, s.views_count AS story_views_count
       FROM episodes e
       INNER JOIN stories s ON s.id = e.story_id
       WHERE e.id = ? AND e.status = 'published' AND s.status = 'published'
       LIMIT 1`,
      [episodeId]
    );

    if (!episode) throw new AppError('Episode not found.', 404);

    const viewerKey = req.user
      ? `user:${req.user.id}`
      : `ip:${String(req.ip || req.headers['x-forwarded-for'] || 'guest').slice(0, 100)}`;

    const recentView = await queryOne(
      `SELECT id FROM views
       WHERE episode_id = ? AND viewer_key = ? AND created_at > DATE_SUB(NOW(), INTERVAL 30 MINUTE)
       LIMIT 1`,
      [episode.id, viewerKey]
    );

    if (!recentView) {
      await query(
        'INSERT INTO views (episode_id, story_id, user_id, viewer_key) VALUES (?, ?, ?, ?)',
        [episode.id, episode.story_id, req.user?.id || null, viewerKey]
      );
      await query('UPDATE episodes SET views_count = views_count + 1 WHERE id = ?', [episode.id]);
      await query('UPDATE stories SET views_count = views_count + 1 WHERE id = ?', [episode.story_id]);
    }

    const updated = await queryOne(
      `SELECT e.views_count AS episodeViews, s.views_count AS storyViews
       FROM episodes e INNER JOIN stories s ON s.id = e.story_id
       WHERE e.id = ? LIMIT 1`,
      [episode.id]
    );

    res.json({
      success: true,
      data: {
        counted: !recentView,
        episodeViews: Number(updated?.episodeViews || episode.views_count),
        storyViews: Number(updated?.storyViews || episode.story_views_count),
      },
    });
  })
);

export default router;
