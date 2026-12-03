import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { dbSslConfig } from '../config/db.js';
import { seedDatabase } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function initDatabase() {
  const force = process.argv.includes('--force');

  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    ssl: dbSslConfig,
    multipleStatements: true,
    charset: 'utf8mb4',
  });

  try {
    console.log(`Ensuring database \`${env.db.database}\` exists...`);
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await conn.query(`USE \`${env.db.database}\``);

    const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
    console.log('Applying database schema...');
    await conn.query(schemaSql);
  } finally {
    await conn.end();
  }

  await seedDatabase({ force });
  console.log('Database initialization complete.');
}

initDatabase()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });
