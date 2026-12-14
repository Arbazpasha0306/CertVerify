import crypto from 'node:crypto';
import { pool } from '../config/db.js';

export async function generateUniqueCredentialId(year = new Date().getFullYear()) {
  const maxAttempts = 20;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const suffix = crypto.randomInt(10000, 100000);
    const candidate = `CV-${year}-${suffix}`;
    const [rows] = await pool.query(
      'SELECT id FROM certificates WHERE credential_id = ? LIMIT 1',
      [candidate]
    );
    if (rows.length === 0) {
      return candidate;
    }
  }

  throw new Error('Unable to generate a unique credential ID. Please try again.');
}
