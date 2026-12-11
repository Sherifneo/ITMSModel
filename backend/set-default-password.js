// One-off CLI: reset every active user's password to a single shared
// temporary value, via SET_DEFAULT_PASSWORD env var (never hardcoded —
// keeps the actual password out of git history and shell scrollback
// re-use). Run manually via SSH; never imported by app.js.
//
// `node set-default-password.js` resets ALL active users.
import mysql from 'mysql2/promise';
import { config } from './src/config.js';
import { hashPassword } from './src/authcore.js';

const newPassword = process.env.SET_DEFAULT_PASSWORD;
if (!newPassword) {
  console.error('Set SET_DEFAULT_PASSWORD before running.');
  process.exit(1);
}

const conn = await mysql.createConnection({
  host: config.db.host, port: config.db.port, user: config.db.user,
  password: config.db.password, database: config.db.name, charset: 'utf8mb4',
});

try {
  const hash = await hashPassword(newPassword);
  const [result] = await conn.query(
    'UPDATE users SET password_hash = ? WHERE active = 1', [hash]);
  console.log(`password reset for ${result.affectedRows} active user(s)`);
} finally {
  await conn.end();
}
