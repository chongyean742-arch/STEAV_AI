import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import { S3Client, DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { env } from './env.js';

async function readInputBuffer(input) {
  if (Buffer.isBuffer(input)) return input;
  if (typeof input === 'string') return fs.readFile(input);
  if (input?.path) return fs.readFile(input.path);
  throw new Error('Invalid thumbnail input');
}

function getSafeVideoMeta(file) {
  const ext = path.extname(file.originalname || '').toLowerCase() || '.mp4';
  const safeExt = ['.mp4', '.webm', '.mov', '.m4v'].includes(ext) ? ext : '.mp4';
  const mimeType = file.mimetype || 'video/mp4';
  return { safeExt, mimeType };
}

/**
 * Local filesystem storage provider (default for local development & VPS Docker volumes).
 */
class LocalStorageProvider {
  constructor(baseDir) {
    this.baseDir = baseDir;
    this.thumbnailsDir = path.join(baseDir, 'thumbnails');
    this.videosDir = path.join(baseDir, 'videos');
    this.tmpDir = path.join(baseDir, 'tmp');
  }

  async ensureDirectories() {
    await fs.mkdir(this.thumbnailsDir, { recursive: true });
    await fs.mkdir(this.videosDir, { recursive: true });
    await fs.mkdir(this.tmpDir, { recursive: true });
  }

  async saveThumbnail(input, options = {}) {
    await this.ensureDirectories();
    const { maxWidth = 1280, quality = 84 } = options;
    const filename = `${uuidv4()}.webp`;
    const destPath = path.join(this.thumbnailsDir, filename);

    const sourceBuffer = await readInputBuffer(input);
    await sharp(sourceBuffer)
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality })
      .toFile(destPath);

    if (input?.path) {
      await fs.unlink(input.path).catch(() => {});
    }

    const stat = await fs.stat(destPath);
    return {
      url: `/uploads/thumbnails/${filename}`,
      filename,
      size: stat.size,
      mimeType: 'image/webp',
    };
  }

  async saveVideo(file) {
    await this.ensureDirectories();
    const { safeExt, mimeType } = getSafeVideoMeta(file);
    const filename = `${uuidv4()}${safeExt}`;
    const destPath = path.join(this.videosDir, filename);

    try {
      await fs.rename(file.path, destPath);
    } catch (err) {
      if (err.code === 'EXDEV') {
        await fs.copyFile(file.path, destPath);
        await fs.unlink(file.path).catch(() => {});
      } else {
        throw err;
      }
    }

    const stat = await fs.stat(destPath);
    return {
      url: `/api/media/videos/${filename}`,
      filename,
      size: stat.size,
      mimeType,
    };
  }

  resolveVideoPath(filename) {
    const cleanName = path.basename(filename);
    const fullPath = path.join(this.videosDir, cleanName);
    if (!fullPath.startsWith(this.videosDir)) return null;
    return fsSync.existsSync(fullPath) ? fullPath : null;
  }

  async deleteMediaByUrl(mediaUrl) {
    if (!mediaUrl || typeof mediaUrl !== 'string') return;
    let relativePath = null;
    if (mediaUrl.startsWith('/uploads/thumbnails/')) {
      relativePath = path.join('thumbnails', path.basename(mediaUrl));
    } else if (mediaUrl.startsWith('/api/media/videos/')) {
      relativePath = path.join('videos', path.basename(mediaUrl));
    } else if (mediaUrl.startsWith('/uploads/videos/')) {
      relativePath = path.join('videos', path.basename(mediaUrl));
    }

    if (!relativePath) return;
    const fullPath = path.join(this.baseDir, relativePath);
    if (!fullPath.startsWith(this.baseDir)) return;
    await fs.unlink(fullPath).catch(() => {});
  }
}

/**
 * S3-compatible object storage provider (works with Cloudflare R2 Free 10GB, AWS S3, Backblaze B2).
 */
class S3StorageProvider {
  constructor(baseDir, s3Config) {
    this.baseDir = baseDir;
    this.tmpDir = path.join(baseDir, 'tmp');
    this.videosDir = path.join(baseDir, 'videos');
    this.bucket = s3Config.bucket;
    this.publicBaseUrl = s3Config.publicBaseUrl;
    this.client = new S3Client({
      region: s3Config.region || 'auto',
      endpoint: s3Config.endpoint || undefined,
      credentials: {
        accessKeyId: s3Config.accessKeyId,
        secretAccessKey: s3Config.secretAccessKey,
      },
    });
  }

  async ensureDirectories() {
    await fs.mkdir(this.tmpDir, { recursive: true });
    await fs.mkdir(this.videosDir, { recursive: true });
  }

  async saveThumbnail(input, options = {}) {
    await this.ensureDirectories();
    const { maxWidth = 1280, quality = 84 } = options;
    const filename = `${uuidv4()}.webp`;
    const key = `thumbnails/${filename}`;

    const sourceBuffer = await readInputBuffer(input);
    const webpBuffer = await sharp(sourceBuffer)
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: webpBuffer,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    if (input?.path) {
      await fs.unlink(input.path).catch(() => {});
    }

    return {
      url: `${this.publicBaseUrl}/${key}`,
      filename,
      size: webpBuffer.length,
      mimeType: 'image/webp',
    };
  }

  async saveVideo(file) {
    await this.ensureDirectories();
    const { safeExt, mimeType } = getSafeVideoMeta(file);
    const filename = `${uuidv4()}${safeExt}`;
    const key = `videos/${filename}`;
    const stat = await fs.stat(file.path);

    const uploader = new Upload({
      client: this.client,
      params: {
        Bucket: this.bucket,
        Key: key,
        Body: fsSync.createReadStream(file.path),
        ContentType: mimeType,
        CacheControl: 'public, max-age=86400',
      },
    });

    await uploader.done();
    await fs.unlink(file.path).catch(() => {});

    return {
      url: `${this.publicBaseUrl}/${key}`,
      filename,
      size: stat.size,
      mimeType,
    };
  }

  resolveVideoPath() {
    return null;
  }

  async deleteMediaByUrl(mediaUrl) {
    if (!mediaUrl || typeof mediaUrl !== 'string' || !this.publicBaseUrl) return;
    if (!mediaUrl.startsWith(this.publicBaseUrl)) return;
    const key = mediaUrl.slice(this.publicBaseUrl.length).replace(/^\/+/, '');
    if (!key) return;
    await this.client
      .send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }))
      .catch(() => {});
  }
}

function createStorageProvider() {
  if (env.storage.driver === 's3') {
    const { bucket, accessKeyId, secretAccessKey, publicBaseUrl } = env.storage.s3;
    if (!bucket || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
      console.warn(
        '[Storage] STORAGE_DRIVER=s3 is missing S3 credentials; falling back to LocalStorageProvider.'
      );
      return new LocalStorageProvider(env.storage.uploadDir);
    }
    return new S3StorageProvider(env.storage.uploadDir, env.storage.s3);
  }
  return new LocalStorageProvider(env.storage.uploadDir);
}

export const storage = createStorageProvider();
