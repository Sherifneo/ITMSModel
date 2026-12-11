// CLI entry point: `node import-workforce.js`. Thin wrapper around
// src/workforce-import.js's importWorkforce() — kept as a separate file
// (rather than folded into that module) specifically so its top-level
// await never enters app.js's import graph; see src/workforce-import.js
// for why that matters on this host.
import mysql from 'mysql2/promise';
import { config } from './src/config.js';
import { importWorkforce } from './src/workforce-import.js';

const conn = await mysql.createConnection({
  host: config.db.host, port: config.db.port, user: config.db.user,
  password: config.db.password, database: config.db.name, charset: 'utf8mb4',
});
try {
  const result = await importWorkforce(conn);
  console.log(`source rows read:        ${result.sourceRowCount}`);
  console.log(`rows inserted:           ${result.inserted}`);
  console.log(`rows skipped (no PN):    ${result.skipped}`);
  console.log(`distinct personnel #s:   ${result.distinctPersonnelNumbers}`);
  console.log(`rows with blank dept:    ${result.blankDepartment}`);
  console.log('workforce import complete');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await conn.end();
}
