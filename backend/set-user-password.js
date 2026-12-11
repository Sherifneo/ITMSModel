// One-off CLI: set a single user's password by email. Deliberately
// separate from set-default-password.js (which resets EVERY active user)
// so the two actions can never be confused for each other at the command
// line. Run manually via SSH; never imported by app.js.
//
// Usage: SET_USER_EMAIL=someone@example.com SET_USER_PASSWORD='...' node set-user-password.js
import mysql from 'mysql2/promise';
import { config } from './src/config.js';
import { hashPassword } from './src/authcore.js';

const email = process.env.SET_USER_EMAIL;
const newPassword = process.env.SET_USER_PASSWORD;
if (!email || !newPassword) {
  console.error('Set SET_USER_EMAIL and SET_USER_PASSWORD before running.');
  process.exit(1);
}

const conn = await mysql.createConnection({
  host: config.db.host, port: config.db.port, user: config.db.user,
  password: config.db.password, database: config.db.name, charset: 'utf8mb4',
});

try {
  const hash = await hashPassword(newPassword);
  const [result] = await conn.query(
    'UPDATE users SET password_hash = ? WHERE email = ? AND active = 1', [hash, email]);
  if (!result.affectedRows) {
    console.error(`no active user found with email ${email}`);
    process.exitCode = 1;
  } else {
    console.log(`password updated for ${email}`);
  }
} finally {
  await conn.end();
}
