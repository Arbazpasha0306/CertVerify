import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(serverRoot, '..');

// Load server/.env first, falling back to repo root .env if present
dotenv.config({ path: path.join(serverRoot, '.env') });
dotenv.config({ path: path.join(repoRoot, '.env') });

const requiredEnvVars = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET', 'FRONTEND_URL'];
const missingVars = requiredEnvVars.filter((key) => !process.env[key]);

if (missingVars.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missingVars.join(', ')}. ` +
      'Copy .env.example to server/.env and fill in the required configuration.'
  );
}

const jwtSecret = process.env.JWT_SECRET.trim();
if (jwtSecret.length < 32 || new Set(jwtSecret).size < 10) {
  throw new Error(
    'JWT_SECRET must be at least 32 characters long with sufficient entropy for secure token signing.'
  );
}

const INSECURE_PLACEHOLDER_PATTERNS = [
  'replace_with',
  'changeme',
  'your_mysql_password',
  'example_secret',
  'yourrealkey',
  'your_api_key',
  'aizasyyour',
];

if (INSECURE_PLACEHOLDER_PATTERNS.some((p) => jwtSecret.toLowerCase().includes(p))) {
  throw new Error('JWT_SECRET cannot use an example placeholder value.');
}

const nodeEnv = process.env.NODE_ENV || 'development';
const dbPassword = process.env.DB_PASSWORD;

if (INSECURE_PLACEHOLDER_PATTERNS.some((p) => dbPassword.toLowerCase().includes(p))) {
  throw new Error('DB_PASSWORD cannot use an example placeholder value.');
}

const allowedOrigins = process.env.FRONTEND_URL.split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (allowedOrigins.length === 0) {
  throw new Error('FRONTEND_URL must define at least one allowed origin URL.');
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const DEPRECATED_GEMINI_MODEL_PREFIXES = ['gemini-1.5-', 'gemini-2.0-', 'gemini-2.5-'];

function resolveGeminiApiKey() {
  const rawKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!rawKey) return null;
  if (INSECURE_PLACEHOLDER_PATTERNS.some((p) => rawKey.toLowerCase().includes(p))) {
    return null;
  }
  return rawKey;
}

function resolveGeminiModel() {
  const rawModel = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  if (!rawModel) return DEFAULT_GEMINI_MODEL;
  if (DEPRECATED_GEMINI_MODEL_PREFIXES.some((prefix) => rawModel.toLowerCase().startsWith(prefix))) {
    console.warn(
      `[CertVerify] Ignoring legacy Gemini model "${rawModel}"; using "${DEFAULT_GEMINI_MODEL}" instead.`
    );
    return DEFAULT_GEMINI_MODEL;
  }
  return rawModel;
}

export const env = {
  port: Number.parseInt(process.env.PORT || '5000', 10),
  nodeEnv,
  allowedOrigins,
  primaryFrontendUrl: allowedOrigins[0],
  db: {
    host: process.env.DB_HOST.trim(),
    port: Number.parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER.trim(),
    password: dbPassword,
    name: process.env.DB_NAME.trim(),
  },
  jwt: {
    secret: jwtSecret,
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
  adminSeed: {
    username: (process.env.ADMIN_USERNAME || '').trim(),
    email: (process.env.ADMIN_EMAIL || '').trim(),
    password: process.env.ADMIN_PASSWORD || '',
    fullName: (process.env.ADMIN_FULL_NAME || '').trim(),
  },
  gemini: {
    apiKey: resolveGeminiApiKey(),
    model: resolveGeminiModel(),
  },
};
