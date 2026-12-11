import mysql from 'mysql2/promise';
import config from './src/config.js';

async function test() {
  const pool = mysql.createPool(config.db);
  try {
    await pool.query('DELETE FROM tasks WHERE id = ?', [22]);
    console.log("Delete successful!");
  } catch (e) {
    console.error(e.message);
  }
  pool.end();
}
test();
