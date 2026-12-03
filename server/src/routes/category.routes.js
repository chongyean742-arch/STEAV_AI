import express from 'express';
import { query } from '../config/db.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const categories = await query(
      `SELECT
        c.id,
        c.name,
        c.slug,
        c.description,
        c.icon,
        c.accent_color,
        c.sort_order,
        COUNT(CASE WHEN s.status = 'published' THEN 1 END) AS story_count
      FROM categories c
      LEFT JOIN stories s ON s.category_id = c.id
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.name ASC`
    );

    res.json({
      success: true,
      data: categories.map((c) => ({
        ...c,
        story_count: Number(c.story_count || 0),
      })),
    });
  })
);

export default router;
