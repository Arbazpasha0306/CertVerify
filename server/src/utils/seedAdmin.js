import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { pool } from '../config/db.js';

const RESERVED_ADMIN_USERNAMES = new Set(['admin', 'administrator', 'root', 'demo', 'test']);

function validateAdminSeedConfig({ username, email, password, fullName }) {
  if (!username || !email || !password || !fullName) {
    throw new Error(
      'ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_FULL_NAME must all be set in server/.env.'
    );
  }

  if (!/^[A-Za-z0-9_.-]{4,50}$/.test(username) || RESERVED_ADMIN_USERNAMES.has(username.toLowerCase())) {
    throw new Error(
      'ADMIN_USERNAME must be 4-50 alphanumeric characters (or _ . -) and cannot use a default/reserved username.'
    );
  }

  const lowerEmail = email.toLowerCase();
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    lowerEmail.endsWith('@yourdomain.example') ||
    lowerEmail.endsWith('@certverify.example')
  ) {
    throw new Error('ADMIN_EMAIL must be a valid non-placeholder administrator email address.');
  }

  if (
    password.length < 12 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    throw new Error(
      'ADMIN_PASSWORD must be at least 12 characters and include uppercase, lowercase, number, and special characters.'
    );
  }

  const lowerPassword = password.toLowerCase();
  if (
    lowerPassword.includes('replace_with') ||
    lowerPassword.includes('changeme') ||
    lowerPassword.includes('certverifydemo')
  ) {
    throw new Error('ADMIN_PASSWORD cannot use a known demo or placeholder value.');
  }
}

export async function ensureSeedAdmin(connection = pool) {
  validateAdminSeedConfig(env.adminSeed);
  const { username, email, password, fullName } = env.adminSeed;

  const [existing] = await connection.query(
    'SELECT id, username FROM admins WHERE username = ? OR email = ? LIMIT 1',
    [username, email]
  );

  const passwordHash = await bcrypt.hash(password, 12);

  if (existing.length > 0) {
    await connection.query(
      'UPDATE admins SET username = ?, email = ?, password_hash = ?, full_name = ? WHERE id = ?',
      [username, email, passwordHash, fullName, existing[0].id]
    );
    return { id: existing[0].id, username, email, updated: true };
  }

  const [result] = await connection.query(
    'INSERT INTO admins (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)',
    [username, email, passwordHash, fullName, 'admin']
  );

  return { id: result.insertId, username, email, updated: false };
}

// Allow direct CLI execution via `npm run db:seed-admin`
const isDirectRun =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/src/utils/seedAdmin.js');

if (isDirectRun) {
  try {
    const res = await ensureSeedAdmin();
    console.log(
      `[CertVerify] Admin account ${res.updated ? 'updated' : 'created'}: ${res.username} (${res.email})`
    );
    await pool.end();
  } catch (error) {
    console.error('[CertVerify] Failed to seed admin:', error.message);
    process.exit(1);
  }
}
