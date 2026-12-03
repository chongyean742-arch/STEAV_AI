import express from 'express';
import { z } from 'zod';
import { query, queryOne } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

const saveHistorySchema = z.object({
  episodeId: z.coerce.number().int().positive(),
  progressSeconds: z.coerce.number().min(0),
  durationSeconds: z.coerce.number().min(0).optional(),
  completed: z.boolean().optional(),
});

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.max(1, Math.min(40, Number.parseInt(req.query.limit, 10) || 20));
    const rows = await query(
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
      LIMIT ${limit}`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: rows.map((row) => {
        const dur = Number(row.effective_duration || 0);
        const prog = Number(row.progress_seconds || 0);
        const percent = dur > 0 ? Math.min(100, Math.round((prog / dur) * 100)) : 0;
        return {
          ...row,
          completed: Boolean(row.completed),
          duration_seconds: dur,
          progress_percent: percent,
        };
      }),
    });
  })
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = saveHistorySchema.parse(req.body);
    const episode = await queryOne(
      `SELECT e.id, e.story_id, e.duration_seconds
       FROM episodes e
       INNER JOIN stories s ON s.id = e.story_id
       WHERE e.id = ? AND e.status = 'published' AND s.status = 'published'
       LIMIT 1`,
      [data.episodeId]
    );

    if (!episode) {
      throw new AppError('Episode not found.', 404);
    }

    const duration = Math.round(data.durationSeconds || episode.duration_seconds || 0);
    const progress = Math.min(
      duration > 0 ? duration : Number.MAX_SAFE_INTEGER,
      Math.max(0, Math.round(data.progressSeconds))
    );
    const isCompleted =
      typeof data.completed === 'boolean'
        ? data.completed
        : duration > 0 && progress >= duration * 0.92;

    await query(
      `INSERT INTO watch_history (user_id, story_id, episode_id, progress_seconds, duration_seconds, completed)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         progress_seconds = VALUES(progress_seconds),
         duration_seconds = GREATEST(duration_seconds, VALUES(duration_seconds)),
         completed = VALUES(completed),
         last_watched_at = CURRENT_TIMESTAMP`,
      [req.user.id, episode.story_id, episode.id, progress, duration, isCompleted ? 1 : 0]
    );

    res.json({
      success: true,
      data: {
        episodeId: episode.id,
        storyId: episode.story_id,
        progressSeconds: progress,
        durationSeconds: duration,
        completed: isCompleted,
      },
    });
  })
);

router.delete(
  '/:episodeId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const episodeId = Number.parseInt(req.params.episodeId, 10);
    if (!episodeId) throw new AppError('Invalid episode ID', 400);

    await query('DELETE FROM watch_history WHERE user_id = ? AND episode_id = ?', [
      req.user.id,
      episodeId,
    ]);

    res.json({ success: true, message: 'Removed from watch history.' });
  })
);

export default router;
