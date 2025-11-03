# Quick Setup Guide

## Step-by-Step Instructions

### 1. Create `.env` File

Create a file named `.env` in the project root with this template:

```env
PORT=3000
APP_URL=https://your-public-domain.com
SHOPIFY_API_KEY=your_api_key_here
SHOPIFY_API_SECRET=your_api_secret_here
SHOPIFY_SCOPES=read_orders,read_products
DATABASE_URL=postgresql://user:password@host:port/database?sslmode=require
DATABASE_SSL=true
```

**How to get your values:**

- **APP_URL**: Your public app URL (ngrok URL, deployed domain, etc.)
- **SHOPIFY_API_KEY** & **SHOPIFY_API_SECRET**: Get from [Shopify Partners](https://partners.shopify.com) → Your App → API credentials
- **DATABASE_URL**: Your PostgreSQL connection string (from Neon, AWS RDS, or local PostgreSQL)
- **DATABASE_SSL**: `true` for cloud databases, `false` for local

**Important**: Make sure there's NO trailing comma after `DATABASE_SSL=true`

### 2. Install Dependencies

```bash
npm install
```

### 3. Setup Database

```bash
npm run migrate
```

This creates all necessary tables in your database.

### 4. Start the Server

```bash
npm run dev
```

### 5. Configure Shopify App

1. Go to https://partners.shopify.com
2. Create a new app or select existing app
3. Set these URLs (use your `APP_URL` from `.env`):
   - **App URL**: Use your `APP_URL` value from `.env`
   - **Allowed redirection URL(s)**: `{YOUR_APP_URL}/shopify/callback`
     - Example: If `APP_URL=https://abc123.ngrok-free.dev`, use `https://abc123.ngrok-free.dev/shopify/callback`
4. Enable scopes: `read_orders` and `read_products`
5. Copy API credentials:
   - Go to **API credentials** section
   - Copy **API key** → paste as `SHOPIFY_API_KEY` in `.env`
   - Copy **API secret key** → paste as `SHOPIFY_API_SECRET` in `.env`

### 6. Access Dashboard

Visit your `APP_URL` from the `.env` file (e.g., `https://your-domain.com`)

### 7. Install App on Your Store

1. Enter shop domain (e.g., `yourstore.myshopify.com`)
2. Click "Install App"
3. Approve permissions
4. Click "Sync Orders" to import orders

## Troubleshooting

**Problem**: "Store domain not found"
- Make sure shop domain format is: `example.myshopify.com` (not `example.com`)

**Problem**: "Redirect URI not whitelisted"
- Use your `APP_URL` from `.env`: `{YOUR_APP_URL}/shopify/callback`
- Example: If `APP_URL=https://abc123.ngrok-free.dev`, use `https://abc123.ngrok-free.dev/shopify/callback`
- No trailing slash!
- URL must match exactly what's in your `.env` file

**Problem**: No images showing
- Make sure `read_products` is in `SHOPIFY_SCOPES`
- Reinstall the app after adding scope

**Problem**: Database connection error
- Check `DATABASE_URL` is correct
- Ensure `DATABASE_SSL=true` (no quotes)

## Next Steps

- Read full documentation in `README.md`
- Set up webhooks for auto-uninstall (optional)
- Customize the UI in `public/index.html`

