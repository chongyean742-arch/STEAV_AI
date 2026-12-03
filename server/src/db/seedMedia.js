import fs from 'fs/promises';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import { storage } from '../config/storage.js';

const execFileAsync = promisify(execFile);

/**
 * Generates an atmospheric cinematic poster/thumbnail using layered SVG art compressed to WebP via sharp.
 * Avoids relying on system fonts inside librsvg so artwork renders crisply on every OS.
 */
export async function generateCinematicThumbnail({
  primary = '#06B6D4',
  secondary = '#1E293B',
  glow = '#38BDF8',
  variant = 0,
}) {
  const shiftX = (variant * 137) % 520;
  const shiftY = (variant * 89) % 240;
  const ringR = 190 + ((variant * 31) % 110);

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#050811"/>
          <stop offset="52%" stop-color="${secondary}"/>
          <stop offset="100%" stop-color="#070B14"/>
        </linearGradient>
        <radialGradient id="orb1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${primary}" stop-opacity="0.72"/>
          <stop offset="55%" stop-color="${primary}" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="${primary}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="orb2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${glow}" stop-opacity="0.48"/>
          <stop offset="100%" stop-color="${glow}" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="beam" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${primary}" stop-opacity="0"/>
          <stop offset="50%" stop-color="${glow}" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="${primary}" stop-opacity="0"/>
        </linearGradient>
      </defs>

      <rect width="1280" height="720" fill="url(#bg)"/>
      <circle cx="${360 + shiftX}" cy="${240 + shiftY}" r="420" fill="url(#orb1)"/>
      <circle cx="${960 - shiftX * 0.6}" cy="${510 - shiftY * 0.5}" r="360" fill="url(#orb2)"/>

      <g opacity="0.22">
        <path d="M-120 ${520 - shiftY * 0.4} Q 420 ${280 + shiftY * 0.3} 1400 ${460 - shiftY * 0.2}"
              fill="none" stroke="${glow}" stroke-width="2.5"/>
        <path d="M-80 ${580 - shiftY * 0.3} Q 540 ${340 + shiftY * 0.4} 1380 ${520 - shiftY * 0.2}"
              fill="none" stroke="${primary}" stroke-width="1.5"/>
      </g>

      <rect x="-150" y="${260 + (variant % 3) * 60}" width="1580" height="90"
            transform="rotate(${-11 + (variant % 5) * 4} 640 360)" fill="url(#beam)"/>

      <g opacity="0.26" fill="none" stroke="${glow}" stroke-width="1.5">
        <circle cx="${780 - (shiftX % 220)}" cy="360" r="${ringR}"/>
        <circle cx="${780 - (shiftX % 220)}" cy="360" r="${Math.round(ringR * 0.68)}" stroke-dasharray="10 14"/>
      </g>

      <g opacity="0.35" fill="#F8FAFC">
        <circle cx="${180 + (variant * 47) % 900}" cy="${110 + (variant * 29) % 450}" r="2.2"/>
        <circle cx="${320 + (variant * 73) % 800}" cy="${160 + (variant * 53) % 420}" r="1.6"/>
        <circle cx="${520 + (variant * 91) % 640}" cy="${90 + (variant * 61) % 500}" r="2.6"/>
        <circle cx="${140 + (variant * 113) % 980}" cy="${220 + (variant * 41) % 390}" r="1.8"/>
      </g>

      <rect x="0" y="0" width="1280" height="720" fill="#000000" opacity="0.14"/>
    </svg>
  `;

  return storage.saveThumbnail(Buffer.from(svg), { maxWidth: 1280, quality: 86 });
}

/**
 * Generates real playable H.264 + AAC MP4 sample videos via ffmpeg when available.
 * Returns array of { url, filename, durationSeconds } or falls back gracefully.
 */
export async function generateSampleVideoPool(configs) {
  await storage.ensureDirectories();
  const hasFfmpeg = await execFileAsync('ffmpeg', ['-version'])
    .then(() => true)
    .catch(() => false);

  const results = [];

  for (let i = 0; i < configs.length; i++) {
    const cfg = configs[i];
    const duration = cfg.durationSeconds || 12;
    const filename = `${uuidv4()}.mp4`;
    const destPath = path.join(storage.videosDir, filename);

    if (hasFfmpeg) {
      const hue = (i * 53) % 360;
      const freq = 220 + i * 35;
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-f',
          'lavfi',
          '-i',
          `gradients=s=1280x720:r=24:d=${duration}:speed=0.45:c0=${cfg.colorA || '0x070B14'}:c1=${cfg.colorB || '0x06B6D4'}:c2=${cfg.colorC || '0x1E293B'}`,
          '-f',
          'lavfi',
          '-i',
          `sine=frequency=${freq}:duration=${duration}`,
          '-vf',
          `hue=h=${hue}:s=1.15,drawbox=x=80:y=60:w=1120:h=600:color=white@0.08:t=2`,
          '-af',
          'volume=0.06,afade=t=in:d=1,afade=t=out:st=' + Math.max(1, duration - 1.5) + ':d=1.5',
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '96k',
          '-movflags',
          '+faststart',
          '-shortest',
          destPath,
        ],
        { timeout: 30000 }
      ).catch(async () => {
        // Simpler filter fallback if older ffmpeg build lacks `gradients` source
        await execFileAsync(
          'ffmpeg',
          [
            '-y',
            '-f',
            'lavfi',
            '-i',
            `testsrc2=size=1280x720:rate=24:duration=${duration}`,
            '-f',
            'lavfi',
            '-i',
            `sine=frequency=${freq}:duration=${duration}`,
            '-vf',
            'eq=brightness=-0.18:saturation=0.85',
            '-af',
            'volume=0.05',
            '-c:v',
            'libx264',
            '-preset',
            'ultrafast',
            '-pix_fmt',
            'yuv420p',
            '-c:a',
            'aac',
            '-b:a',
            '96k',
            '-movflags',
            '+faststart',
            '-shortest',
            destPath,
          ],
          { timeout: 30000 }
        );
      });
    } else {
      throw new Error(
        'ffmpeg was not found on PATH to generate sample MP4 videos. Please install ffmpeg or upload videos via the Admin dashboard.'
      );
    }

    results.push({
      filePath: destPath,
      url: `/api/media/videos/${filename}`,
      durationSeconds: duration,
    });
  }

  return results;
}

export async function cloneVideoFromPool(poolItem) {
  const tempCopyPath = path.join(storage.tmpDir, `${uuidv4()}.mp4`);
  await fs.copyFile(poolItem.filePath, tempCopyPath);
  const saved = await storage.saveVideo({
    path: tempCopyPath,
    originalname: 'sample.mp4',
    mimetype: 'video/mp4',
  });
  return {
    url: saved.url,
    durationSeconds: poolItem.durationSeconds,
  };
}
