import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.join(__dirname, '../.env');

const env = {};
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2];
  }
}

async function testDelete() {
  console.log("Connecting to", env.DB_NAME, "as", env.DB_USER);
  const pool = mysql.createPool({
    host: env.DB_HOST === 'localhost' ? '127.0.0.1' : env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  });

  const conn = await pool.getConnection();
  await conn.beginTransaction();

  try {
    const [rows] = await conn.query('SELECT id FROM tasks LIMIT 1');
    if (rows.length === 0) {
      console.log('No tasks found to delete');
      return;
    }
    const taskId = rows[0].id;
    console.log('Attempting to delete task ID:', taskId);

    await conn.query('DELETE FROM task_assignments WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM task_dependencies WHERE task_id = ? OR depends_on_task_id = ?', [taskId, taskId]);
    await conn.query('DELETE FROM tms_task_comments WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM tms_task_history WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM task_activity WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM task_history WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM task_status_history WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM tms_task_attachments WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM task_tags WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM tasks WHERE id = ?', [taskId]);

    await conn.rollback(); 
    console.log('Delete logic ran without throwing SQL errors!');
  } catch (error) {
    console.error('SQL Error during delete simulation:', error.message);
    await conn.rollback();
  } finally {
    conn.release();
    await pool.end();
  }
}

testDelete();
