import express from 'express';
import dayjs from 'dayjs';
import { getPool } from '../utils/db.js';
import { getShopAccessToken } from './store.js';
import { shopifyAdminFetch } from './client.js';

const router = express.Router();

// GET /sync/orders?shop=xxx.myshopify.com
router.get('/orders', async (req, res) => {
  const { shop } = req.query;
  if (!shop) return res.status(400).json({ error: 'Missing shop' });
  const accessToken = await getShopAccessToken(shop);
  if (!accessToken) return res.status(401).json({ error: 'Shop not installed' });
  try {
    const sixtyDaysAgoIso = dayjs().subtract(60, 'day').toISOString();
    let endpoint = `/admin/api/2024-10/orders.json?status=any&created_at_min=${encodeURIComponent(
      sixtyDaysAgoIso
    )}&limit=250&fields=id,created_at,financial_status,fulfillment_status,order_number,currency,total_price`;
    const pool = getPool();
    let imported = 0;
    let pageCount = 0;

    while (endpoint && pageCount < 10) {
      const { data, status } = await shopifyAdminFetch({ shop, accessToken, path: endpoint, method: 'GET' });
      if (status >= 400) return res.status(status).json({ error: 'Shopify error', details: data });
      const orders = data.orders || [];
      for (const o of orders) {
        await pool.query(
          `INSERT INTO orders (shop, order_id, status, total_price, currency, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (shop, order_id) DO UPDATE SET status = EXCLUDED.status, total_price = EXCLUDED.total_price, currency = EXCLUDED.currency, created_at = EXCLUDED.created_at`,
          [shop, String(o.id), o.financial_status || null, o.total_price || null, o.currency || null, o.created_at]
        );
        imported += 1;
      }
      // pagination via Link header: not available here since using helper; iterate once
      endpoint = null;
      pageCount += 1;
    }
    res.json({ ok: true, imported });
  } catch (_err) {
    res.status(500).json({ error: 'Sync failed' });
  }
});

export default router;



