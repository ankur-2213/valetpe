import express from 'express';
import crypto from 'crypto';
import { saveShopToken, removeShop } from './store.js';

const SHOPIFY_API_KEY = process.env.SHOPIFY_API_KEY;
const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET;
const APP_URL = process.env.APP_URL; // e.g., https://your-app.com

const SCOPES = (process.env.SHOPIFY_SCOPES || 'read_orders').split(',');

const router = express.Router();

// Helper to verify webhook HMAC (optional but recommended)
function verifyWebhook(data, hmac) {
  if (!SHOPIFY_API_SECRET || !hmac) return true; // Skip verification if no secret
  const hash = crypto
    .createHmac('sha256', SHOPIFY_API_SECRET)
    .update(data, 'utf8')
    .digest('base64');
  return hash === hmac;
}

// Start OAuth
router.get('/auth', (req, res) => {
  const { shop } = req.query;
  if (!shop) return res.status(400).send('Missing shop');
  const state = crypto.randomBytes(16).toString('hex');
  const redirectUri = `${APP_URL}/shopify/callback`;
  const installUrl = `https://${shop}/admin/oauth/authorize?client_id=${SHOPIFY_API_KEY}&scope=${encodeURIComponent(
    SCOPES.join(',')
  )}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
  res.cookie('shopify_oauth_state', state, { httpOnly: true, sameSite: 'lax', secure: true });
  res.redirect(installUrl);
});

// OAuth callback
router.get('/callback', async (req, res) => {
  try {
    const { shop, code, state } = req.query;
    const savedState = req.cookies?.shopify_oauth_state;
    if (!shop || !code || !state || state !== savedState) return res.status(400).send('Invalid OAuth');

    const hRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: SHOPIFY_API_KEY, client_secret: SHOPIFY_API_SECRET, code })
    });
    const tokenJson = await hRes.json();
    if (!hRes.ok) return res.status(400).send('Token exchange failed');
    await saveShopToken(shop, tokenJson.access_token, tokenJson.scope);
    res.clearCookie('shopify_oauth_state');
    // redirect to dashboard with shop param
    res.redirect(`/?shop=${encodeURIComponent(shop)}`);
  } catch (_err) {
    res.status(500).send('OAuth error');
  }
});

// Webhook: App uninstall
router.post('/webhook/uninstall', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const hmac = req.get('X-Shopify-Hmac-Sha256');
    const shop = req.get('X-Shopify-Shop-Domain');
    const body = req.body.toString('utf8');
    
    // Verify webhook (optional but recommended)
    if (!verifyWebhook(body, hmac)) {
      return res.status(401).send('Unauthorized');
    }

    if (shop) {
      await removeShop(shop);
      console.log(`Shop uninstalled via webhook: ${shop}`);
    }
    
    res.status(200).send('OK');
  } catch (err) {
    console.error('Uninstall webhook error:', err);
    res.status(500).send('Error');
  }
});

// Manual endpoint to remove a shop (for testing/manual cleanup)
router.post('/uninstall', express.json(), async (req, res) => {
  try {
    const { shop } = req.body;
    if (!shop) return res.status(400).json({ error: 'Missing shop' });
    
    await removeShop(shop);
    res.json({ success: true, message: `Shop ${shop} removed` });
  } catch (err) {
    console.error('Manual uninstall error:', err);
    res.status(500).json({ error: 'Failed to remove shop' });
  }
});

export default router;



