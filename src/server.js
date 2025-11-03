import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { createPool } from './utils/db.js';
import ordersRouter from './routes/orders.js';
import authRouter from './shopify/auth.js';
import syncRouter from './shopify/sync.js';

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Database pool (ensure connection on boot)
createPool();

// Routes
app.use('/shopify', authRouter);
app.use('/orders', ordersRouter);
app.use('/sync', syncRouter);

// Static dashboard
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(__dirname, '../public')));

// Health
app.get('/health', (_req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
function start(port) {
  const server = app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Server listening on http://localhost:${port}`);
  });
  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      const next = Number(port) + 1;
      // eslint-disable-next-line no-console
      console.warn(`Port ${port} in use, trying ${next}...`);
      start(next);
    } else {
      throw err;
    }
  });
}

start(Number(PORT));



