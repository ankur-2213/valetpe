import express from 'express';
import { getPool } from '../utils/db.js';
import { getShopAccessToken } from '../shopify/store.js';
import { shopifyAdminFetch } from '../shopify/client.js';

const router = express.Router();

// GET /orders/shops - get list of installed shops
router.get('/shops', async (req, res) => {
  try {
    const pool = getPool();
    const shopsResult = await pool.query('SELECT shop, created_at FROM shops ORDER BY created_at DESC');
    res.json({ shops: shopsResult.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch shops' });
  }
});

// GET /orders - list all orders from DB (only for installed shops)
router.get('/', async (req, res) => {
  try {
    const pool = getPool();
    
    // First, get all installed shops
    const shopsResult = await pool.query('SELECT shop FROM shops');
    const allShops = shopsResult.rows.map(row => row.shop);
    
    if (allShops.length === 0) {
      // No shops installed
      return res.json({ orders: [], installedShops: [] });
    }
    
    // Verify tokens are still valid (check if shop is still installed)
    // Use Promise.allSettled to verify all shops in parallel
    const verificationPromises = allShops.map(async (shop) => {
      try {
        const accessToken = await getShopAccessToken(shop);
        if (!accessToken) {
          // Token doesn't exist, remove shop
          await pool.query('DELETE FROM shops WHERE shop=$1', [shop]);
          return null;
        }
        
        // Try a simple API call to verify token is valid
        const { status } = await shopifyAdminFetch({
          shop,
          accessToken,
          path: '/admin/api/2024-10/shop.json',
          method: 'GET'
        });
        
        // 401 means token is invalid (shop uninstalled)
        if (status === 401) {
          await pool.query('DELETE FROM shops WHERE shop=$1', [shop]);
          return null;
        }
        
        // Status 200 or other means valid
        return shop;
      } catch (err) {
        // If verification fails, assume shop is still valid (don't remove)
        // In production, you might want to be more strict
        return shop;
      }
    });
    
    const results = await Promise.allSettled(verificationPromises);
    const validShops = results
      .map(result => result.status === 'fulfilled' ? result.value : null)
      .filter(shop => shop !== null);
    
    if (validShops.length === 0) {
      return res.json({ 
        orders: [], 
        installedShops: [],
        stats: {
          total_orders: 0,
          shops_with_orders: 0,
          total_value: 0,
          avg_order_value: 0,
          paid_orders: 0,
          pending_orders: 0,
          orders_last_7_days: 0,
          orders_last_30_days: 0
        }
      });
    }
    
    // Only fetch orders from valid installed shops
    const result = await pool.query(
      `SELECT id, shop, order_id as "orderId", status, total_price as "totalPrice", currency, created_at as "createdAt" 
       FROM orders 
       WHERE shop = ANY($1::text[])
       ORDER BY created_at DESC LIMIT 500`,
      [validShops]
    );
    
    // Calculate statistics
    const statsResult = await pool.query(
      `SELECT 
        COUNT(*)::INTEGER as total_orders,
        COUNT(DISTINCT shop)::INTEGER as shops_with_orders,
        COALESCE(SUM(total_price), 0)::NUMERIC as total_value,
        COALESCE(AVG(total_price), 0)::NUMERIC as avg_order_value,
        COUNT(CASE WHEN status = 'paid' THEN 1 END)::INTEGER as paid_orders,
        COUNT(CASE WHEN status = 'pending' THEN 1 END)::INTEGER as pending_orders,
        COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END)::INTEGER as orders_last_7_days,
        COUNT(CASE WHEN created_at >= NOW() - INTERVAL '30 days' THEN 1 END)::INTEGER as orders_last_30_days
       FROM orders 
       WHERE shop = ANY($1::text[])`,
      [validShops]
    );
    
    const stats = statsResult.rows[0] || {
      total_orders: 0,
      shops_with_orders: 0,
      total_value: 0,
      avg_order_value: 0,
      paid_orders: 0,
      pending_orders: 0,
      orders_last_7_days: 0,
      orders_last_30_days: 0
    };
    
    res.json({ 
      orders: result.rows, 
      installedShops: validShops,
      stats: stats
    });
  } catch (err) {
    console.error('Orders fetch error:', err);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// GET /orders/:orderId - details via Shopify Admin API
router.get('/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const { shop } = req.query; // requires shop param
    if (!shop) return res.status(400).json({ error: 'Missing shop' });
    const accessToken = await getShopAccessToken(shop);
    if (!accessToken) return res.status(401).json({ error: 'Shop not installed' });
    
    // Fetch order details with line_items including images
    // Note: Shopify REST API includes line_items with image data by default
    const { data, status } = await shopifyAdminFetch({
      shop,
      accessToken,
      path: `/admin/api/2024-10/orders/${orderId}.json`,
      method: 'GET'
    });
    if (status >= 400) return res.status(status).json({ error: 'Shopify error', details: data });
    
    const pool = getPool();
    const order = data.order || data;
    
    // Enrich line items with product images if missing
    // Shopify line_items may not include images, so we fetch from products
    if (order.line_items && order.line_items.length > 0) {
      // Fetch product images for products that don't have images in line_items
      // Note: This requires read_products scope, but we'll try anyway
      const productFetchPromises = order.line_items.map(async (lineItem) => {
        // Check if line_item already has an image (as string or object)
        const hasImage = lineItem.image && (
          typeof lineItem.image === 'string' || 
          (typeof lineItem.image === 'object' && lineItem.image.src)
        );
        
        if (!hasImage && lineItem.product_id) {
          try {
            const { data: productData, status: productStatus } = await shopifyAdminFetch({
              shop,
              accessToken,
              path: `/admin/api/2024-10/products/${lineItem.product_id}.json?fields=id,images`,
              method: 'GET'
            });
            
            if (productStatus === 200 && productData.product?.images?.length > 0) {
              // Use first product image as string URL
              lineItem.image = productData.product.images[0].src;
            }
          } catch (err) {
            // Silently fail - product might not exist, no access, or scope issue
            // User might need read_products scope
          }
        }
      });
      
      // Wait for all product fetches to complete (in parallel)
      await Promise.allSettled(productFetchPromises);
    }
    
    // Fetch fulfilment_items from database for this order's line items
    const lineItemIds = (order.line_items || []).map(item => item.id);
    let fulfilmentItems = [];
    let images = [];
    
    if (lineItemIds.length > 0) {
      // Fetch fulfilment_items associated with these line items
      const lineItemIdsStr = lineItemIds.map(String);
      const fulfilmentResult = await pool.query(
        `SELECT return_id, line_item_id, qty, reason, image_url 
         FROM fulfilment_items 
         WHERE line_item_id = ANY($1::text[])`,
        [lineItemIdsStr]
      );
      fulfilmentItems = fulfilmentResult.rows || [];
      
      // Fetch images associated with return items
      const returnItemIds = fulfilmentItems.map(fi => fi.return_id).filter(Boolean);
      if (returnItemIds.length > 0) {
        const imagesResult = await pool.query(
          `SELECT image_url, return_item_id 
           FROM images 
           WHERE return_item_id = ANY($1::text[])`,
          [returnItemIds]
        );
        images = imagesResult.rows || [];
      }
    }
    
    // Combine Shopify order data with database fulfilment items and images
    res.json({
      order: order,
      fulfilment_items: fulfilmentItems,
      images: images
    });
  } catch (_err) {
    console.error('Order details error:', _err);
    res.status(500).json({ error: 'Failed to fetch order details' });
  }
});

export default router;



