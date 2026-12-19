import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL || 'postgres://localhost:5432/goodamerica';

// Local Postgres needs no SSL; hosted databases (Neon, Supabase, RDS…) require it.
// Auto-detected from the connection string host so a missing PG_SSL can't break deploys.
let isLocalHost = true;
try {
  const host = new URL(connectionString).hostname;
  isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '';
} catch {
  isLocalHost = true;
}
const useSsl = process.env.PG_SSL !== undefined
  ? process.env.PG_SSL === 'true'
  : !isLocalHost;

export const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  // Hosted Postgres (Neon/Supabase/RDS) can be slow to accept a new connection
  // after idling; without these a single slow connect hangs the whole request
  // until the browser gives up. Fail fast, then let the client retry.
  max: Number(process.env.PG_POOL_MAX || 5),
  idleTimeoutMillis: 30 * 1000,
  connectionTimeoutMillis: Number(process.env.PG_CONNECT_TIMEOUT_MS || 10000),
  keepAlive: true,
  // A pathological query must never hold a request open forever.
  statement_timeout: Number(process.env.PG_STATEMENT_TIMEOUT_MS || 20000),
  query_timeout: Number(process.env.PG_QUERY_TIMEOUT_MS || 22000),
  application_name: 'good-america-api'
});

export const query = (text, params) => pool.query(text, params);

// Run fn inside a database transaction; rolls back on any error.
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
