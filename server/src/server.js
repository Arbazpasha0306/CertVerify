import app from './app.js';
import { pool, verifyDatabaseConnection } from './config/db.js';
import { env } from './config/env.js';

async function verifyDatabaseWithRetry(maxAttempts = 5, delayMs = 2000) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await verifyDatabaseConnection();
      return;
    } catch (error) {
      if (attempt === maxAttempts) {
        throw error;
      }
      console.warn(
        `[CertVerify] Waiting for MySQL (${error.code || error.message}) — retry ${attempt}/${maxAttempts - 1}...`
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function startServer() {
  try {
    await verifyDatabaseWithRetry();
    console.log(`[CertVerify] Connected to MySQL database "${env.db.name}" at ${env.db.host}:${env.db.port}`);

    const server = app.listen(env.port, () => {
      console.log(`[CertVerify] API server running on http://localhost:${env.port}`);
    });

    const shutdown = async (signal) => {
      console.log(`[CertVerify] Received ${signal}. Closing server gracefully...`);
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('[CertVerify] Failed to start API server:', error.message);
    process.exit(1);
  }
}

startServer();
