import crypto from 'crypto';
import { queryOne } from '../config/db.js';

export function toSlug(text) {
  const cleaned = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

  if (cleaned) return cleaned.slice(0, 200);
  return `story-${crypto.randomBytes(4).toString('hex')}`;
}

export async function generateUniqueSlug(table, title, excludeId = null) {
  const allowedTables = new Set(['stories', 'categories']);
  if (!allowedTables.has(table)) {
    throw new Error(`Invalid slug table: ${table}`);
  }

  const base = toSlug(title);
  let candidate = base;
  let counter = 1;

  while (true) {
    const existing = excludeId
      ? await queryOne(`SELECT id FROM ${table} WHERE slug = ? AND id != ? LIMIT 1`, [candidate, excludeId])
      : await queryOne(`SELECT id FROM ${table} WHERE slug = ? LIMIT 1`, [candidate]);

    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}
