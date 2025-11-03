import { getPool } from '../utils/db.js';

export async function saveShopToken(shop, accessToken, scope) {
  const pool = getPool();
  await pool.query(
    `INSERT INTO shops (shop, access_token, scope)
     VALUES ($1, $2, $3)
     ON CONFLICT (shop) DO UPDATE SET access_token = EXCLUDED.access_token, scope = EXCLUDED.scope, updated_at = NOW()`,
    [shop, accessToken, scope || null]
  );
}

export async function getShopAccessToken(shop) {
  const pool = getPool();
  const r = await pool.query('SELECT access_token FROM shops WHERE shop=$1', [shop]);
  return r.rows[0]?.access_token || null;
}

export async function removeShop(shop) {
  const pool = getPool();
  await pool.query('DELETE FROM shops WHERE shop=$1', [shop]);
  // Also optionally clean up orders (or keep them for historical data)
  // await pool.query('DELETE FROM orders WHERE shop=$1', [shop]);
}



