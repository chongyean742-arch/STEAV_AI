import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { dbSslConfig, query } from '../config/db.js';
import { seedDatabase } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function ensureSchemaInitialized() {
  const existingTables = await query("SHOW TABLES LIKE 'users'");
  if (existingTables.length > 0) {
    return;
  }

  console.log('Fresh MySQL database detected — initializing STEAV_AI schema and sample data...');
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    ssl: dbSslConfig,
    multipleStatements: true,
    charset: 'utf8mb4',
  });

  try {
    const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
    await conn.query(schemaSql);
  } finally {
    await conn.end();
  }

  await seedDatabase({ force: false });
}
