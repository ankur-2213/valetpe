import 'dotenv/config';
import { getPool } from '../src/utils/db.js';

async function run() {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS shops (
      shop TEXT PRIMARY KEY,
      access_token TEXT NOT NULL,
      scope TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id BIGSERIAL PRIMARY KEY,
      shop TEXT NOT NULL,
      order_id TEXT NOT NULL,
      status TEXT,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL,
      UNIQUE (shop, order_id)
    );
  `);
  
  // Add new columns if they don't exist (for existing databases)
  await pool.query(`
    DO $$ 
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='total_price') THEN
        ALTER TABLE orders ADD COLUMN total_price NUMERIC(10, 2);
      END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='currency') THEN
        ALTER TABLE orders ADD COLUMN currency TEXT;
      END IF;
    END $$;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS fulfilment_items (
      return_id TEXT,
      line_item_id TEXT,
      qty INTEGER,
      reason TEXT,
      image_url TEXT
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS images (
      image_url TEXT,
      return_item_id TEXT
    );
  `);

  // eslint-disable-next-line no-console
  console.log('Migrations completed');
  await pool.end();
}

run().catch((e) => {
  // eslint-disable-next-line no-console
  console.error(e);
  process.exit(1);
});



