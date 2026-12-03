import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, queryOne } from '../config/db.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email is required').max(190).toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100).optional(),
});

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const regSetting = await queryOne(
      "SELECT setting_value FROM site_settings WHERE setting_key = 'allow_registration' LIMIT 1"
    );
    if (regSetting && regSetting.setting_value === 'false') {
      throw new AppError('New registrations are currently disabled by the administrator.', 403);
    }

    const data = registerSchema.parse(req.body);
    const existing = await queryOne('SELECT id FROM users WHERE email = ? LIMIT 1', [data.email]);
    if (existing) {
      throw new AppError('An account with this email already exists.', 409);
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const result = await query(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'user')",
      [data.name, data.email, passwordHash]
    );

    const user = await queryOne(
      'SELECT id, name, email, role, avatar_url, is_active, created_at FROM users WHERE id = ?',
      [result.insertId]
    );

    const token = signAuthToken(user);
    res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      data: { user, token },
    });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const userRow = await queryOne(
      'SELECT id, name, email, password_hash, role, avatar_url, is_active, created_at FROM users WHERE email = ? LIMIT 1',
      [data.email]
    );

    if (!userRow) {
      throw new AppError('Invalid email or password.', 401);
    }

    if (!userRow.is_active) {
      throw new AppError('Your account has been deactivated. Contact support.', 403);
    }

    const isMatch = await bcrypt.compare(data.password, userRow.password_hash);
    if (!isMatch) {
      throw new AppError('Invalid email or password.', 401);
    }

    const { password_hash: _removed, ...user } = userRow;
    const token = signAuthToken(user);

    res.json({
      success: true,
      message: 'Signed in successfully.',
      data: { user, token },
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const stats = await queryOne(
      `SELECT
        (SELECT COUNT(*) FROM likes WHERE user_id = ?) AS likesCount,
        (SELECT COUNT(*) FROM watch_history WHERE user_id = ?) AS historyCount`,
      [req.user.id, req.user.id]
    );

    res.json({
      success: true,
      data: {
        user: req.user,
        stats: {
          likesCount: Number(stats?.likesCount || 0),
          historyCount: Number(stats?.historyCount || 0),
        },
      },
    });
  })
);

router.put(
  '/profile',
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = profileSchema.parse(req.body);

    if (data.name) {
      await query('UPDATE users SET name = ? WHERE id = ?', [data.name, req.user.id]);
    }

    if (data.newPassword) {
      if (!data.currentPassword) {
        throw new AppError('Current password is required to set a new password.', 400);
      }
      const userRow = await queryOne('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
      const valid = await bcrypt.compare(data.currentPassword, userRow.password_hash);
      if (!valid) {
        throw new AppError('Current password is incorrect.', 400);
      }
      const newHash = await bcrypt.hash(data.newPassword, 10);
      await query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
    }

    const updated = await queryOne(
      'SELECT id, name, email, role, avatar_url, is_active, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      data: { user: updated },
    });
  })
);

export default router;
