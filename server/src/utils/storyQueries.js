import { query } from '../config/db.js';

export const STORY_CARD_SELECT = `
  SELECT
    s.id,
    s.title,
    s.slug,
    s.description,
    s.thumbnail_url,
    COALESCE(s.backdrop_url, s.thumbnail_url) AS backdrop_url,
    s.category_id,
    s.story_type,
    s.status,
    s.is_featured,
    s.release_date,
    s.views_count,
    s.likes_count,
    s.created_at,
    c.name AS category_name,
    c.slug AS category_slug,
    c.accent_color AS category_accent,
    COALESCE(ep_stats.episode_count, 0) AS episode_count,
    COALESCE(ep_stats.latest_episode_number, 0) AS latest_episode_number,
    COALESCE(ep_stats.first_episode_id, NULL) AS first_episode_id,
    COALESCE(ep_stats.first_episode_number, NULL) AS first_episode_number,
    COALESCE(ep_stats.first_episode_duration, 0) AS first_episode_duration,
    COALESCE(ep_stats.total_duration_seconds, 0) AS total_duration_seconds
  FROM stories s
  INNER JOIN categories c ON c.id = s.category_id
  LEFT JOIN (
    SELECT
      story_id,
      COUNT(*) AS episode_count,
      MAX(episode_number) AS latest_episode_number,
      MIN(episode_number) AS first_episode_number,
      SUBSTRING_INDEX(GROUP_CONCAT(id ORDER BY episode_number ASC), ',', 1) AS first_episode_id,
      SUBSTRING_INDEX(GROUP_CONCAT(duration_seconds ORDER BY episode_number ASC), ',', 1) AS first_episode_duration,
      SUM(duration_seconds) AS total_duration_seconds
    FROM episodes
    WHERE status = 'published'
    GROUP BY story_id
  ) ep_stats ON ep_stats.story_id = s.id
`;

export function normalizeStoryRow(row) {
  if (!row) return null;
  return {
    ...row,
    is_featured: Boolean(row.is_featured),
    views_count: Number(row.views_count || 0),
    likes_count: Number(row.likes_count || 0),
    episode_count: Number(row.episode_count || 0),
    latest_episode_number: Number(row.latest_episode_number || 0),
    first_episode_id: row.first_episode_id ? Number(row.first_episode_id) : null,
    first_episode_number: row.first_episode_number ? Number(row.first_episode_number) : null,
    first_episode_duration: Number(row.first_episode_duration || 0),
    total_duration_seconds: Number(row.total_duration_seconds || 0),
  };
}

export async function getRecommendedStories({ categoryId, excludeStoryId, limit = 6 }) {
  const safeLimit = Math.max(1, Math.min(20, Number(limit) || 6));
  const rows = await query(
    `${STORY_CARD_SELECT}
     WHERE s.status = 'published' AND s.id != ?
     ORDER BY (s.category_id = ?) DESC, s.views_count DESC, s.created_at DESC
     LIMIT ${safeLimit}`,
    [excludeStoryId, categoryId]
  );
  return rows.map(normalizeStoryRow);
}
