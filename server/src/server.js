import { env } from './config/env.js';
import { testDatabaseConnection } from './config/db.js';
import { storage } from './config/storage.js';
import { ensureSchemaInitialized } from './db/ensureSchema.js';
import { createApp } from './app.js';

async function startServer() {
  try {
    await storage.ensureDirectories();
    await testDatabaseConnection();
    await ensureSchemaInitialized();
    const app = createApp();

    const server = app.listen(env.port, () => {
      console.log(`STEAV_AI API server running on http://localhost:${env.port}`);
      console.log(`Storage driver: ${env.storage.driver} (${env.storage.uploadDir})`);
    });
    server.requestTimeout = 0;
  } catch (err) {
    console.error('Failed to start STEAV_AI server:', err.message);
    process.exit(1);
  }
}

startServer();
