const mysql = require('mysql2/promise');
const config = require('./backend/src/config');
async function test() {
  const pool = mysql.createPool(config.db);
  try {
    await pool.query('DELETE FROM tasks WHERE id = ?', [21]);
  } catch (e) {
    console.error(e.message);
  }
  pool.end();
}
test();
