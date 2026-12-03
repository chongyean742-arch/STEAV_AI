import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { queryOne } from '../config/db.js';
import { AppError } from './errorHandler.js';

export function signAuthToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

async function resolveUserFromToken(token) {
  if (!token) return null;
  const decoded = jwt.verify(token, env.jwt.secret);
  const user = await queryOne(
    'SELECT id, name, email, role, avatar_url, is_active, created_at FROM users WHERE id = ? LIMIT 1',
    [decoded.sub]
  );
  if (!user || !user.is_active) return null;
  return user;
}

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

export async function requireAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError('Authentication required. Please sign in.', 401);
    }
    const user = await resolveUserFromToken(token);
    if (!user) {
      throw new AppError('Session expired or account inactive. Please sign in again.', 401);
    }
    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(new AppError('Invalid or expired authentication token.', 401));
    }
    next(err);
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      req.user = null;
      return next();
    }
    req.user = await resolveUserFromToken(token).catch(() => null);
    next();
  } catch {
    req.user = null;
    next();
  }
}

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }
  if (req.user.role !== 'admin') {
    return next(new AppError('Forbidden. Admin privileges are required.', 403));
  }
  next();
}
