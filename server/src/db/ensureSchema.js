import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { dbSslConfig } from '../config/db.js';
import { seedDatabase } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function ensureSchemaInitialized() {
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    ssl: dbSslConfig,
    multipleStatements: true,
    charset: 'utf8mb4',
  });

  let needsSeed = false;
  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await conn.query(`USE \`${env.db.database}\``);

    const [existingTables] = await conn.query("SHOW TABLES LIKE 'users'");
    if (existingTables.length === 0) {
      console.log('Fresh MySQL database detected — initializing STEAV_AI schema and sample data...');
      const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
      await conn.query(schemaSql);
      needsSeed = true;
    }
  } finally {
    await conn.end();
  }

  if (needsSeed) {
    await seedDatabase({ force: false });
  }
}
