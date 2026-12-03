import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { query, queryOne } from '../config/db.js';
import { storage } from '../config/storage.js';
import {
  generateCinematicThumbnail,
  generateSampleVideoPool,
  cloneVideoFromPool,
} from './seedMedia.js';

const CATEGORIES = [
  {
    name: 'Action',
    slug: 'action',
    description: 'High-stakes chases, tactical thrillers, and adrenaline cinema.',
    icon: 'Flame',
    accent_color: '#EF4444',
    sort_order: 1,
  },
  {
    name: 'Comedy',
    slug: 'comedy',
    description: 'Sharp wit, workplace chaos, and feel-good laughs.',
    icon: 'Smile',
    accent_color: '#F59E0B',
    sort_order: 2,
  },
  {
    name: 'Drama',
    slug: 'drama',
    description: 'Character-driven stories rich with emotion and tension.',
    icon: 'Theater',
    accent_color: '#EC4899',
    sort_order: 3,
  },
  {
    name: 'Romance',
    slug: 'romance',
    description: 'Heartfelt connections, modern love stories, and timeless longing.',
    icon: 'Heart',
    accent_color: '#F43F5E',
    sort_order: 4,
  },
  {
    name: 'Horror',
    slug: 'horror',
    description: 'Eerie mysteries, late-night dread, and psychological chills.',
    icon: 'Ghost',
    accent_color: '#8B5CF6',
    sort_order: 5,
  },
  {
    name: 'Fantasy',
    slug: 'fantasy',
    description: 'Enchanted realms, ancient relics, and mythic adventures.',
    icon: 'Sparkles',
    accent_color: '#06B6D4',
    sort_order: 6,
  },
  {
    name: 'Adventure',
    slug: 'adventure',
    description: 'Expeditions across uncharted horizons and wild frontiers.',
    icon: 'Compass',
    accent_color: '#10B981',
    sort_order: 7,
  },
  {
    name: 'Kids',
    slug: 'kids',
    description: 'Wholesome, imaginative tales crafted for younger audiences.',
    icon: 'Star',
    accent_color: '#38BDF8',
    sort_order: 8,
  },
  {
    name: 'AI Story',
    slug: 'ai-story',
    description: 'Futuristic narratives, synthetic minds, and AI-crafted worlds.',
    icon: 'Cpu',
    accent_color: '#22D3EE',
    sort_order: 9,
  },
];

const SAMPLE_STORIES = [
  {
    title: 'ស្នេហ៍ក្នុងទីក្រុង',
    slug: 'ស្នេហ៍ក្នុងទីក្រុង',
    categorySlug: 'romance',
    storyType: 'series',
    isFeatured: true,
    releaseDate: '2026-02-14',
    viewsCount: 14820,
    likesCount: 1240,
    palette: { primary: '#F43F5E', secondary: '#261024', glow: '#FB7185' },
    description:
      'Amidst the neon-lit avenues and quiet monsoon evenings of Phnom Penh, two strangers working opposite shifts at a riverside bookshop-cafe cross paths through handwritten notes left inside borrowed novels.',
    episodes: [
      {
        episodeNumber: 1,
        title: 'ភ្លៀងរាត្រីដំបូង — First Night Rain',
        description: 'A sudden downpour traps Dara and Sokha beneath the glass awning of Riverside Press.',
        poolIndex: 0,
      },
      {
        episodeNumber: 2,
        title: 'កាហ្វេពេលព្រឹក — Morning Coffee',
        description: 'An unsigned margin note sparks a playful daily ritual between early and late shifts.',
        poolIndex: 1,
      },
      {
        episodeNumber: 3,
        title: 'ពាក្យសន្យាក្រោមស្ពាន — Promise Under the Bridge',
        description: 'Misunderstandings and career crossroads threaten to pull their quiet world apart.',
        poolIndex: 2,
      },
      {
        episodeNumber: 4,
        title: 'ពន្លឺថ្ងៃថ្មី — Light of a New Day',
        description: 'Season finale: lanterns drift over the Mekong as a long-awaited truth is spoken.',
        poolIndex: 3,
      },
    ],
  },
  {
    title: 'Neon Horizon',
    slug: 'neon-horizon',
    categorySlug: 'ai-story',
    storyType: 'series',
    isFeatured: true,
    releaseDate: '2026-03-01',
    viewsCount: 22450,
    likesCount: 1890,
    palette: { primary: '#06B6D4', secondary: '#0A1D2E', glow: '#22D3EE' },
    description:
      'In 2089 orbital station Meridian-9, an archival AI begins dreaming memories that belong to its missing creator—forcing the crew to question who really built the station.',
    episodes: [
      {
        episodeNumber: 1,
        title: 'Awakening Protocol',
        description: 'Telemetry logs reveal unauthorized dreams inside Meridian Core.',
        poolIndex: 1,
      },
      {
        episodeNumber: 2,
        title: 'Ghost in the Grid',
        description: 'Commander Lin decodes encrypted star-maps hidden in synthetic voice audio.',
        poolIndex: 3,
      },
      {
        episodeNumber: 3,
        title: 'Zero Day Orbit',
        description: 'A solar storm forces humans and AI to trust each other to survive reentry.',
        poolIndex: 4,
      },
    ],
  },
  {
    title: 'The Last Lantern',
    slug: 'the-last-lantern',
    categorySlug: 'fantasy',
    storyType: 'series',
    isFeatured: true,
    releaseDate: '2026-01-20',
    viewsCount: 18300,
    likesCount: 1520,
    palette: { primary: '#0EA5E9', secondary: '#141B33', glow: '#67E8F9' },
    description:
      'When the starlight wells of Elderwood begin to fade, a young lantern-keeper sets out across floating glass valleys to rekindle the final ember before winter becomes eternal.',
    episodes: [
      {
        episodeNumber: 1,
        title: 'Ashes of Elderwood',
        description: 'The valley lanterns flicker out one by one on the eve of the solstice.',
        poolIndex: 2,
      },
      {
        episodeNumber: 2,
        title: 'The Moonbound Key',
        description: 'Crossing the sunken mirror bridge guarded by clockwork owls.',
        poolIndex: 0,
      },
      {
        episodeNumber: 3,
        title: 'Crown of Embers',
        description: 'The final spark awaits inside the summit observatory.',
        poolIndex: 4,
      },
    ],
  },
  {
    title: 'Midnight Signal',
    slug: 'midnight-signal',
    categorySlug: 'horror',
    storyType: 'movie',
    isFeatured: false,
    releaseDate: '2026-02-02',
    viewsCount: 11900,
    likesCount: 840,
    palette: { primary: '#8B5CF6', secondary: '#170E29', glow: '#A78BFA' },
    description:
      'A remote radio astronomer picks up an impossible broadcast from a decommissioned lighthouse island—transmitting voices recorded twenty-four hours in the future.',
    episodes: [
      {
        episodeNumber: 1,
        title: 'Midnight Signal (Full Feature)',
        description: 'Complete feature-length thriller.',
        poolIndex: 4,
      },
    ],
  },
  {
    title: 'Skyward Drift',
    slug: 'skyward-drift',
    categorySlug: 'adventure',
    storyType: 'series',
    isFeatured: false,
    releaseDate: '2025-12-18',
    viewsCount: 9640,
    likesCount: 710,
    palette: { primary: '#10B981', secondary: '#0C2420', glow: '#34D399' },
    description:
      'Two teenage glider pilots discover an unmapped archipelago suspended above the trade-wind currents and race rival treasure hunters to document its lost observatory.',
    episodes: [
      {
        episodeNumber: 1,
        title: 'Beyond the Cloudline',
        description: 'An unexpected updraft carries the twin-wing craft above 20,000 feet.',
        poolIndex: 3,
      },
      {
        episodeNumber: 2,
        title: 'Islands of Glass',
        description: 'Landing on emerald cliffs where ancient wind chimes sing.',
        poolIndex: 1,
      },
    ],
  },
  {
    title: 'Echoes of Tomorrow',
    slug: 'echoes-of-tomorrow',
    categorySlug: 'drama',
    storyType: 'movie',
    isFeatured: false,
    releaseDate: '2026-01-08',
    viewsCount: 8420,
    likesCount: 685,
    palette: { primary: '#EC4899', secondary: '#241122', glow: '#F472B6' },
    description:
      'After returning home to restore his late grandfather’s vinyl pressing studio, a disillusioned composer uncovers an unreleased master tape that reunites an estranged family.',
    episodes: [
      {
        episodeNumber: 1,
        title: 'Echoes of Tomorrow (Feature Film)',
        description: 'Full drama film.',
        poolIndex: 0,
      },
    ],
  },
  {
    title: 'Pocket Dragon Tales',
    slug: 'pocket-dragon-tales',
    categorySlug: 'kids',
    storyType: 'series',
    isFeatured: false,
    releaseDate: '2025-11-30',
    viewsCount: 7310,
    likesCount: 590,
    palette: { primary: '#38BDF8', secondary: '#112238', glow: '#7DD3FC' },
    description:
      'Maya finds a teacup-sized cloud dragon in her backpack who sneezes sparkling soap bubbles whenever he gets excited.',
    episodes: [
      {
        episodeNumber: 1,
        title: 'The Teacup Egg',
        description: 'A tiny surprise hatches right before morning school assembly.',
        poolIndex: 2,
      },
      {
        episodeNumber: 2,
        title: 'Cloudberry Picnic',
        description: 'Chasing runaway marshmallow clouds across the backyard hills.',
        poolIndex: 1,
      },
    ],
  },
  {
    title: 'Office Chaos 99',
    slug: 'office-chaos-99',
    categorySlug: 'comedy',
    storyType: 'series',
    isFeatured: false,
    releaseDate: '2026-02-22',
    viewsCount: 10580,
    likesCount: 910,
    palette: { primary: '#F59E0B', secondary: '#261B0D', glow: '#FBBF24' },
    description:
      'When an eccentric startup moves into a retro 1990s mall basement, its six chaotic employees turn every minor software bug into an all-hands comedy disaster.',
    episodes: [
      {
        episodeNumber: 1,
        title: 'The Missing Espresso Machine',
        description: 'A heist investigation interrupts product launch morning.',
        poolIndex: 1,
      },
      {
        episodeNumber: 2,
        title: 'Reply-All Apocalypse',
        description: 'One accidental email triggers twenty-four hours of pure panic.',
        poolIndex: 3,
      },
    ],
  },
  {
    title: 'Iron Pulse',
    slug: 'iron-pulse',
    categorySlug: 'action',
    storyType: 'movie',
    isFeatured: false,
    releaseDate: '2026-02-18',
    viewsCount: 16210,
    likesCount: 1320,
    palette: { primary: '#EF4444', secondary: '#260E12', glow: '#F87171' },
    description:
      'A retired courier has six hours to recover a stolen black-box drive across rain-soaked rooftops and subterranean rail tunnels before the city grid locks down.',
    episodes: [
      {
        episodeNumber: 1,
        title: 'Iron Pulse (Full Movie)',
        description: 'Non-stop action feature.',
        poolIndex: 4,
      },
    ],
  },
];

export async function seedDatabase({ force = false } = {}) {
  await storage.ensureDirectories();

  if (force) {
    await query('SET FOREIGN_KEY_CHECKS = 0');
    await query('TRUNCATE TABLE watch_history');
    await query('TRUNCATE TABLE likes');
    await query('TRUNCATE TABLE views');
    await query('TRUNCATE TABLE episodes');
    await query('TRUNCATE TABLE stories');
    await query('TRUNCATE TABLE categories');
    await query('TRUNCATE TABLE users');
    await query('SET FOREIGN_KEY_CHECKS = 1');
  }

  // 1. Default site settings
  const defaultSettings = [
    ['site_name', 'STEAV_AI'],
    ['site_tagline', 'Original Cinema & Episodic Stories'],
    ['allow_registration', 'true'],
    ['featured_autoplay', 'true'],
  ];
  for (const [k, v] of defaultSettings) {
    await query(
      `INSERT IGNORE INTO site_settings (setting_key, setting_value) VALUES (?, ?)`,
      [k, v]
    );
  }

  // 2. Seed Users
  let adminUser = await queryOne('SELECT id FROM users WHERE email = ? LIMIT 1', [
    env.seedAdmin.email,
  ]);
  if (!adminUser) {
    const adminHash = await bcrypt.hash(env.seedAdmin.password, 10);
    const res = await query(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')",
      [env.seedAdmin.name, env.seedAdmin.email, adminHash]
    );
    adminUser = { id: res.insertId };
  }

  let demoViewer = await queryOne('SELECT id FROM users WHERE email = ? LIMIT 1', [
    'viewer@storyhub.local',
  ]);
  if (!demoViewer) {
    const viewerHash = await bcrypt.hash('Viewer@12345', 10);
    const res = await query(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'user')",
      ['Sokha Viewer', 'viewer@storyhub.local', viewerHash]
    );
    demoViewer = { id: res.insertId };
  }

  // 3. Seed Categories
  for (const cat of CATEGORIES) {
    await query(
      `INSERT IGNORE INTO categories (name, slug, description, icon, accent_color, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [cat.name, cat.slug, cat.description, cat.icon, cat.accent_color, cat.sort_order]
    );
  }

  const existingStories = await queryOne('SELECT COUNT(*) AS cnt FROM stories');
  if (Number(existingStories?.cnt || 0) > 0 && !force) {
    console.log('Database already contains stories; skipping sample story seeding.');
    return;
  }

  // 4. Generate real sample MP4 video pool and thumbnails
  console.log('Generating sample MP4 video clips and compressed WebP thumbnails...');
  const videoPool = await generateSampleVideoPool([
    { durationSeconds: 12, colorA: '0x070B14', colorB: '0xF43F5E', colorC: '0x1E1B4B' },
    { durationSeconds: 14, colorA: '0x060A14', colorB: '0x06B6D4', colorC: '0x0F172A' },
    { durationSeconds: 13, colorA: '0x080D1A', colorB: '0x0EA5E9', colorC: '0x1E293B' },
    { durationSeconds: 15, colorA: '0x071014', colorB: '0x10B981', colorC: '0x111827' },
    { durationSeconds: 12, colorA: '0x0B0814', colorB: '0x8B5CF6', colorC: '0x1F1638' },
  ]);

  const catRows = await query('SELECT id, slug FROM categories');
  const categoryBySlug = Object.fromEntries(catRows.map((c) => [c.slug, c.id]));

  const createdEpisodesForHistory = [];

  for (let sIdx = 0; sIdx < SAMPLE_STORIES.length; sIdx++) {
    const story = SAMPLE_STORIES[sIdx];
    const categoryId = categoryBySlug[story.categorySlug];
    if (!categoryId) continue;

    const storyThumb = await generateCinematicThumbnail({
      ...story.palette,
      variant: sIdx + 1,
    });

    const storyResult = await query(
      `INSERT INTO stories
        (title, slug, description, thumbnail_url, backdrop_url, category_id, story_type, status, is_featured, release_date, views_count, likes_count, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?, ?, ?)`,
      [
        story.title,
        story.slug,
        story.description,
        storyThumb.url,
        storyThumb.url,
        categoryId,
        story.storyType,
        story.isFeatured ? 1 : 0,
        story.releaseDate,
        story.viewsCount,
        story.likesCount,
        adminUser.id,
      ]
    );

    const storyId = storyResult.insertId;

    for (let eIdx = 0; eIdx < story.episodes.length; eIdx++) {
      const ep = story.episodes[eIdx];
      const poolItem = videoPool[ep.poolIndex % videoPool.length];
      const clonedVideo = await cloneVideoFromPool(poolItem);
      const epThumb = await generateCinematicThumbnail({
        ...story.palette,
        variant: (sIdx + 1) * 10 + eIdx + 3,
      });

      const epViews = Math.max(400, Math.round(story.viewsCount / story.episodes.length));
      const epRes = await query(
        `INSERT INTO episodes
          (story_id, episode_number, title, description, video_url, thumbnail_url, duration_seconds, status, views_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?)`,
        [
          storyId,
          ep.episodeNumber,
          ep.title,
          ep.description,
          clonedVideo.url,
          epThumb.url,
          clonedVideo.durationSeconds,
          epViews,
        ]
      );

      if (sIdx < 3 && eIdx === 0) {
        createdEpisodesForHistory.push({
          storyId,
          episodeId: epRes.insertId,
          duration: clonedVideo.durationSeconds,
          progress: Math.max(3, Math.round(clonedVideo.durationSeconds * (0.35 + sIdx * 0.2))),
        });
      }
    }
  }

  // Clean up original pool source files (episodes hold their own independent copies)
  // Wait: the pool created 5 files directly in videosDir; let's delete the 5 template files so no orphan files stay on disk!
  const fsPromises = await import('fs/promises');
  await Promise.all(videoPool.map((v) => fsPromises.unlink(v.filePath).catch(() => {})));

  // 5. Seed initial watch history & likes for demo viewer & admin so Continue Watching works immediately
  for (const userObj of [adminUser, demoViewer]) {
    for (const item of createdEpisodesForHistory) {
      await query(
        `INSERT IGNORE INTO watch_history (user_id, story_id, episode_id, progress_seconds, duration_seconds, completed)
         VALUES (?, ?, ?, ?, ?, 0)`,
        [userObj.id, item.storyId, item.episodeId, item.progress, item.duration]
      );
    }
    if (createdEpisodesForHistory[0]) {
      await query(
        'INSERT IGNORE INTO likes (user_id, story_id) VALUES (?, ?)',
        [userObj.id, createdEpisodesForHistory[0].storyId]
      );
    }
  }

  console.log('Seeded STEAV_AI sample categories, stories, episodes, users, and media successfully.');
}

// Allow direct execution: node src/db/seed.js [--force]
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const force = process.argv.includes('--force');
  seedDatabase({ force })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seeding failed:', err);
      process.exit(1);
    });
}
