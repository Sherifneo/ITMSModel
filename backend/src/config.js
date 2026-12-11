// Env-based config. Reads .env (KEY=VALUE lines) if present, then process.env.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const envPath = path.join(root, '.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

function required(key) {
  const v = process.env[key];
  if (!v) throw new Error(`Missing required env var ${key} (see .env.example)`);
  return v;
}

export const config = {
  port: Number(process.env.PORT || 3001),
  corsOrigin: process.env.CORS_ORIGIN || '*',
  // Attachment storage. MUST live outside the Passenger per-deploy version
  // folder — that directory is replaced wholesale on every auto-deploy (the
  // same mechanism that wipes .env), which would orphan every uploaded file.
  // Default resolves to a sibling of the app root, e.g. ~/uploads.
  uploadDir: process.env.UPLOAD_DIR || path.join(root, '..', 'sbahc-pmts-uploads'),
  tokenPepper: required('TOKEN_PEPPER'),
  sessionHours: 12,
  db: {
    // Force IPv4 loopback: Hostinger's MySQL grants are scoped to
    // 'localhost'/'127.0.0.1', not '::1', and Node 22 resolves the
    // 'localhost' hostname to IPv6 first on this host, causing
    // ER_ACCESS_DENIED_ERROR even with correct credentials.
    host: (process.env.DB_HOST || 'localhost') === 'localhost' ? '127.0.0.1' : process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    name: required('DB_NAME'),
    user: required('DB_USER'),
    password: process.env.DB_PASSWORD || '',
  },
};
