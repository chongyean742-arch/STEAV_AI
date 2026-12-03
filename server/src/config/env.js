import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl:
    process.env.CLIENT_URL ||
    (process.env.NODE_ENV === 'production' ? '*' : 'http://localhost:5173'),
  db: {
    host: process.env.DB_HOST || process.env.MYSQLHOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || process.env.MYSQLPORT) || 3306,
    user: process.env.DB_USER || process.env.MYSQLUSER || 'root',
    password: process.env.DB_PASSWORD ?? process.env.MYSQLPASSWORD ?? '',
    database: process.env.DB_NAME || process.env.MYSQLDATABASE || 'story_hub',
    ssl: process.env.DB_SSL === 'true' || process.env.DB_SSL === '1',
    sslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'storyhub_dev_fallback_secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  storage: {
    driver: process.env.STORAGE_DRIVER || 'local',
    uploadDir: path.resolve(serverRoot, process.env.UPLOAD_DIR || 'uploads'),
    maxThumbnailBytes: (Number(process.env.MAX_THUMBNAIL_MB) || 20) * 1024 * 1024,
    maxVideoBytes: (Number(process.env.MAX_VIDEO_MB) || 2048) * 1024 * 1024,
    s3: {
      bucket: process.env.S3_BUCKET || '',
      region: process.env.S3_REGION || 'auto',
      endpoint: process.env.S3_ENDPOINT || '',
      accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
      publicBaseUrl: (process.env.S3_PUBLIC_BASE_URL || '').replace(/\/+$/, ''),
    },
  },
  seedAdmin: {
    name: process.env.ADMIN_NAME || 'STEAV_AI Admin',
    email: process.env.ADMIN_EMAIL || 'admin@storyhub.local',
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
  },
  serverRoot,
};
