# Shopify Order Dashboard

A web application to manage and view Shopify orders with order details, line items, product images, and fulfilment tracking.

## Tech Stack

- Node.js + Express (ESM)
- PostgreSQL (Neon Serverless)
- Shopify OAuth 2.0 + REST Admin API

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Create a `.env` file in the project root:

```env
PORT=3000
APP_URL=https://your-public-domain.com
SHOPIFY_API_KEY=your_api_key_here
SHOPIFY_API_SECRET=your_api_secret_here
SHOPIFY_SCOPES=read_orders,read_products
DATABASE_URL=postgresql://user:password@host:port/database?sslmode=require
DATABASE_SSL=true
```

**How to get values:**
- **APP_URL**: Your public app URL (ngrok, deployed domain, etc.)
- **SHOPIFY_API_KEY/SECRET**: [Shopify Partners](https://partners.shopify.com) → Your App → API credentials
- **DATABASE_URL**: PostgreSQL connection string (Neon, AWS RDS, or local)
- **DATABASE_SSL**: `true` for cloud databases, `false` for local

### 3. Setup Database

```bash
npm run migrate
```

### 4. Start Server

```bash
npm run dev
```

Visit `http://localhost:3000` or your `APP_URL`.

## Shopify App Setup

1. **Create App** in [Shopify Partners Dashboard](https://partners.shopify.com)
   - App URL: Your `APP_URL` from `.env`
   - Redirect URL: `{YOUR_APP_URL}/shopify/callback`

2. **Enable Scopes**: `read_orders`, `read_products`

3. **Get Credentials**: Copy API key and secret from **API credentials** section → add to `.env`

4. **Install App**: Visit your dashboard → enter shop domain → click "Install App"

5. **Sync Orders**: Enter shop domain → click "Sync Orders"

## Optional: Webhook Setup

For auto-uninstall cleanup:
- **Event**: `app/uninstalled`
- **URL**: `{YOUR_APP_URL}/shopify/webhook/uninstall`

## API Endpoints

- `GET /orders` - List orders from installed shops
- `GET /orders/:orderId?shop={shop}` - Get order details
- `GET /sync/orders?shop={shop}` - Sync last 60 days
- `POST /shopify/uninstall` - Manually remove shop

## Troubleshooting

**"Store domain not found"**
- Use format: `example.myshopify.com` (not `example.com`)

**"Redirect URI not whitelisted"**
- Add `{YOUR_APP_URL}/shopify/callback` to Shopify app settings (no trailing slash)

**No images showing**
- Ensure `read_products` is in `SHOPIFY_SCOPES`
- Reinstall the app after adding scope

**Database connection error**
- Verify `DATABASE_URL` is correct
- Set `DATABASE_SSL=true` for cloud databases

## Database Schema

- `shops` - Shop installations (shop, access_token, scope, timestamps)
- `orders` - Order metadata (id, shop, order_id, status, created_at)
- `fulfilment_items` - Return items (return_id, line_item_id, qty, reason, image_url)
- `images` - Return item images (image_url, return_item_id)

## Scripts

- `npm run dev` - Development server with auto-reload
- `npm start` - Production server
- `npm run migrate` - Run database migrations

## Notes

- Order details are fetched live from Shopify API
- Product images auto-fetch when missing from line items
- Uninstalled shops are automatically removed on token verification
