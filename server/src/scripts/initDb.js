import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { ensureSeedAdmin } from '../utils/seedAdmin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../../..');

async function initDatabase() {
  const schemaPath = path.join(repoRoot, 'database', 'schema.sql');
  const seedPath = path.join(repoRoot, 'database', 'seed.sql');

  const schemaSql = await fs.readFile(schemaPath, 'utf8');
  const seedSql = await fs.readFile(seedPath, 'utf8');

  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });

  try {
    console.log('[CertVerify] Applying database/schema.sql...');
    await connection.query(schemaSql);

    await connection.changeUser({ database: env.db.name });

    console.log('[CertVerify] Applying database/seed.sql (demonstration certificates)...');
    await connection.query(seedSql);

    console.log('[CertVerify] Seeding configured admin account with bcrypt password hash...');
    const adminResult = await ensureSeedAdmin(connection);
    await connection.query(
      'UPDATE certificates SET created_by = ? WHERE created_by IS NULL AND is_demo_data = TRUE',
      [adminResult.id]
    );

    const [rows] = await connection.query('SELECT COUNT(*) AS certCount FROM certificates');
    console.log(
      `[CertVerify] Database initialized successfully (${rows[0].certCount} certificates in ${env.db.name}).`
    );
  } finally {
    await connection.end();
  }
}

initDatabase().catch((error) => {
  console.error('[CertVerify] Database initialization failed:', error.message);
  process.exit(1);
});
