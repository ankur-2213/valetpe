import pg from 'pg';
import { neon, neonConfig } from '@neondatabase/serverless';

let pool;

export function createPool() {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL || buildLocalConnectionString();

  // Avoid logging secrets; show only host hint
  try {
    const url = new URL(connectionString);
    // eslint-disable-next-line no-console
    console.log('Connecting to Postgres host:', url.hostname);
  } catch (_) {
    // ignore malformed URL logging
  }

  if (/\.neon\.tech/i.test(connectionString)) {
    // Use Neon serverless driver over HTTPS (avoids port 5432 blocks)
    neonConfig.fetchConnectionCache = true;
    const sql = neon(connectionString);
    pool = {
      query: async (text, params) => {
        const rows = await sql(text, params);
        return { rows };
      },
      end: async () => {},
    };
  } else {
    const ssl = resolveSSL(connectionString);
    pool = new pg.Pool({
      connectionString,
      ssl,
      keepAlive: true,
      connectionTimeoutMillis: 15000,
      idleTimeoutMillis: 30000,
      max: 10,
    });
  }
  return pool;
}

export function getPool() {
  if (!pool) {
    return createPool();
  }
  return pool;
}

function buildLocalConnectionString() {
  const user = process.env.PGUSER || 'postgres';
  const password = process.env.PGPASSWORD || 'postgres';
  const host = process.env.PGHOST || 'localhost';
  const port = process.env.PGPORT || '5432';
  const db = process.env.PGDATABASE || 'shopify_orders';
  return `postgres://${user}:${password}@${host}:${port}/${db}`;
}

function resolveSSL(connectionString) {
  // Force SSL for Neon or when explicitly requested
  const forceSSL =
    process.env.DATABASE_SSL === 'true' ||
    /\.neon\.tech/i.test(connectionString) ||
    /sslmode=require/i.test(connectionString);

  if (forceSSL) {
    return { rejectUnauthorized: false };
  }
  return false;
}



