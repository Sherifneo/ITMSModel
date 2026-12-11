// Numbered-migration runner. Applies migrations/*.sql in order, records each
// in schema_migrations, skips already-applied files. Safe to re-run.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { config } from './src/config.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

const conn = await mysql.createConnection({
  host: config.db.host, port: config.db.port, user: config.db.user,
  password: config.db.password, database: config.db.name,
  multipleStatements: true, charset: 'utf8mb4',
});

await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
  filename VARCHAR(120) PRIMARY KEY,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
const [done] = await conn.query('SELECT filename FROM schema_migrations');
const applied = new Set(done.map((r) => r.filename));

for (const f of files) {
  if (applied.has(f)) { console.log(`skip   ${f}`); continue; }
  const sql = await readFile(path.join(dir, f), 'utf8');
  console.log(`apply  ${f}`);
  await conn.query(sql);
  await conn.query('INSERT INTO schema_migrations (filename) VALUES (?)', [f]);
}
console.log('migrations complete');
await conn.end();
