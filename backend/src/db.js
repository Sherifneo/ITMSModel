import mysql from 'mysql2/promise';
import { config } from './config.js';

export const pool = mysql.createPool({
  host: config.db.host, port: config.db.port, user: config.db.user,
  password: config.db.password, database: config.db.name,
  connectionLimit: 8, charset: 'utf8mb4', namedPlaceholders: false,
});

// Run fn inside a transaction; rolls back on throw.
export async function tx(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const out = await fn(conn);
    await conn.commit();
    return out;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
