import pg from 'pg';
import { config } from '../config.js';

// Return COUNT() (bigint) as JS numbers instead of strings.
pg.types.setTypeParser(20, (v) => parseInt(v, 10));
// Keep DATE columns as plain 'YYYY-MM-DD' strings (no timezone shifts).
pg.types.setTypeParser(1082, (v) => v);

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  ssl: config.databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false },
});

export const query = (text, params) => pool.query(text, params);

/** Run fn inside a transaction; commits on success, rolls back on throw. */
export async function withTx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
